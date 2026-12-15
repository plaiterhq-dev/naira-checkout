/** Merchant webhooks: register endpoints, refuse private addresses, sign events and deliver them with retries. */
import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { createHmac, randomBytes } from "node:crypto";
import { after } from "next/server";
import { newId, one, q } from "./db";
import type { Checkout } from "./gateway";

export type WebhookEvent = "checkout.paid" | "checkout.settled" | "checkout.test";

export async function createEndpoint(merchant: string, url: string) {
  const id = newId("we", 8);
  const secret = `whsec_${randomBytes(24).toString("base64url")}`;
  await q("insert into webhook_endpoints (id, merchant, url, secret) values ($1,$2,$3,$4)", [id, merchant, url, secret]);
  return { id, url, secret };
}

export async function listEndpoints(merchant: string) {
  const rows = await q(
    `select e.id, e.url, e.secret, e.created_at,
       (select row_to_json(d) from (select event, status_code, last_error, attempts, created_at, delivered_at
          from webhook_deliveries where endpoint_id = e.id order by created_at desc limit 1) d) as last
     from webhook_endpoints e where e.merchant = $1 and e.disabled_at is null order by e.created_at desc`,
    [merchant],
  );
  return rows.map((r) => ({
    id: String(r.id),
    url: String(r.url),
    secret: String(r.secret),
    created_at: new Date(r.created_at as string).toISOString(),
    last: (r.last as Record<string, unknown> | null) ?? null,
  }));
}

export async function disableEndpoint(id: string, merchant: string) {
  return Boolean(await one("update webhook_endpoints set disabled_at = now() where id = $1 and merchant = $2 and disabled_at is null returning id", [id, merchant]));
}

const DEV = process.env.NODE_ENV !== "production";

function privateV4(v: string) {
  const [a, b] = v.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}

/** An IPv6 address as eight 16-bit numbers, or null. Handles "::" and a trailing dotted IPv4 part. */
function v6Groups(ip: string): number[] | null {
  let s = ip.toLowerCase().split("%")[0];
  const dotted = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const [a, b, c, d] = dotted[1].split(".").map(Number);
    s = s.slice(0, -dotted[1].length) + ((a << 8) | b).toString(16) + ":" + ((c << 8) | d).toString(16);
  }
  const [head, tail] = s.split("::");
  const h = head ? head.split(":") : [];
  const t = tail !== undefined && tail ? tail.split(":") : [];
  const fill = tail !== undefined ? 8 - h.length - t.length : 0;
  if (fill < 0) return null;
  const all = [...h, ...Array(fill).fill("0"), ...t].map((x) => parseInt(x, 16));
  return all.length === 8 && all.every((x) => x >= 0 && x <= 0xffff) ? all : null;
}

const v4From = (hi: number, lo: number) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;

/** Loopback, private, link-local and other non-public addresses, which webhooks must never reach in production. */
function privateAddress(ip: string): boolean {
  if (isIP(ip) === 4) return privateV4(ip);
  const g = v6Groups(ip);
  if (!g) return true;
  const zero = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (zero(8)) return true; // ::
  if (zero(7) && g[7] === 1) return true; // ::1
  if (zero(5) && g[5] === 0xffff) return privateV4(v4From(g[6], g[7])); // ::ffff:a.b.c.d
  if (zero(6)) return privateV4(v4From(g[6], g[7])); // ::a.b.c.d (deprecated compatible form)
  if (g[0] === 0x64 && g[1] === 0xff9b) return privateV4(v4From(g[6], g[7])); // NAT64
  if (g[0] === 0x2002) return privateV4(v4From(g[1], g[2])); // 6to4
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  return false;
}

/** True if the host is, or resolves to, a non-public address. */
async function privateHost(hostname: string) {
  const h = hostname.replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal")) return true;
  if (isIP(h)) return privateAddress(h);
  const found = await lookup(h, { all: true }).catch(() => []);
  return found.length === 0 || found.some((a) => privateAddress(a.address));
}

/** Checks a webhook address: public https in production; http on this machine is allowed while developing. */
export async function readWebhookUrl(v: unknown): Promise<string | { error: string }> {
  if (typeof v !== "string" || !v.trim()) return { error: "Enter your webhook address." };
  let u: URL;
  try {
    u = new URL(v.trim());
  } catch {
    return { error: "That isn't a valid web address." };
  }
  const local = DEV && u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname);
  if (u.protocol !== "https:" && !local) return { error: "Webhook addresses must start with https://" };
  if (!DEV && (await privateHost(u.hostname))) return { error: "Webhook addresses must be on the public internet." };
  return u.toString();
}

/**
 * The signature header: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>" keyed with the endpoint's secret>.
 * Receivers recompute it and reject anything older than five minutes.
 */
export function sign(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
}

export function eventBody(event: WebhookEvent, data: Record<string, unknown>) {
  return JSON.stringify({ id: newId("evt", 10), type: event, created: Math.floor(Date.now() / 1000), data });
}

async function post(url: string, secret: string, body: string) {
  try {
    // Checked again at send time: a name can be pointed at a private address after it was registered.
    if (!DEV && (await privateHost(new URL(url).hostname))) return { status: null, error: "Address isn't on the public internet" };
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "checkout-signature": sign(secret, body), "user-agent": "Checkout-Webhooks/1" },
      body,
      // Redirects aren't followed: one could point at an internal address.
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    return { status: r.status, error: r.ok ? null : r.status >= 300 && r.status < 400 ? "Redirects aren't followed" : `Answered ${r.status}` };
  } catch (e) {
    return { status: null, error: (e as Error).message.slice(0, 200) };
  }
}

/** Sends one event to one endpoint, retrying twice, and records how it went. */
export async function deliver(endpoint: { id: string; url: string; secret: string }, checkoutId: string, event: WebhookEvent, body: string) {
  const id = newId("whd", 10);
  await q("insert into webhook_deliveries (id, endpoint_id, checkout_id, event) values ($1,$2,$3,$4)", [id, endpoint.id, checkoutId, event]);
  let res: { status: number | null; error: string | null } = { status: null, error: null };
  for (let attempt = 1; attempt <= 3; attempt++) {
    res = await post(endpoint.url, endpoint.secret, body);
    await q(
      `update webhook_deliveries set attempts = $2, status_code = $3, last_error = $4,
         delivered_at = case when $4::text is null then now() else null end where id = $1`,
      [id, attempt, res.status, res.error],
    );
    if (!res.error) break;
    await new Promise((s) => setTimeout(s, attempt * 2000));
  }
  return res;
}

/** Tells every one of the merchant's endpoints about a checkout, after the response has gone out. */
export function notify(c: Checkout, event: WebhookEvent, data: Record<string, unknown>) {
  const run = async () => {
    const endpoints = await q<{ id: string; url: string; secret: string }>(
      "select id, url, secret from webhook_endpoints where merchant = $1 and disabled_at is null",
      [c.merchant],
    );
    const body = eventBody(event, data);
    await Promise.all(endpoints.map((e) => deliver(e, c.id, event, body)));
  };
  try {
    after(run);
  } catch {
    void run(); // outside a request (scripts): send now
  }
}
