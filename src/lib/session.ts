import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isCurrency, type CurrencyCode } from "./currencies";
import { newId, one, q } from "./db";

/**
 * Merchants sign in with their email: we send a 6-digit code, they type it in. No passwords and
 * no crypto wallet: merchants are paid in naira to their bank. The session is a small signed cookie.
 */

const COOKIE = "ck_session";
const SESSION_DAYS = 14;
const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const DEMO_DAYS = 1;

export type Merchant = {
  id: string;
  email: string;
  handle: string | null;
  name: string | null;
  currency: CurrencyCode;
  markup_pct: number;
  busha_recipient_id: string | null;
  bank_code: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_last4: string | null;
  /** True when signed in through the shared demo button: bank and store settings are then read-only. */
  demo: boolean;
};

function secret() {
  const s = process.env.SESSION_SECRET || process.env.LINK_SECRET;
  if (!s) throw new Error("SESSION_SECRET is missing from .env");
  return s;
}
const key = () => createHmac("sha256", secret()).update("checkout-session-v2").digest();
const mac = (payload: string) => createHmac("sha256", key()).update(payload).digest("base64url");
const codeHash = (email: string, code: string) => createHmac("sha256", secret()).update(`code:${email}:${code}`).digest("hex");

export const normalEmail = (v: unknown) => {
  const e = typeof v === "string" ? v.trim().toLowerCase() : "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 200 ? e : null;
};

/** Emails a fresh sign-in code (Resend). Without RESEND_API_KEY in development, prints it to the server log instead. */
export async function sendSignInCode(email: string): Promise<string | null> {
  const recent = await one("select 1 from email_codes where email = $1 and expires_at > now() + interval '9 minutes 30 seconds'", [email]);
  if (recent) return "We just sent a code. Wait a few seconds before asking for another.";
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await q(
    `insert into email_codes (email, code_hash, attempts, expires_at) values ($1, $2, 0, now() + interval '${CODE_MINUTES} minutes')
     on conflict (email) do update set code_hash = $2, attempts = 0, expires_at = excluded.expires_at`,
    [email, codeHash(email, code)],
  );
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") return "Email sign-in isn't set up on this server.";
    console.log(`\n[dev] Sign-in code for ${email}: ${code}\n`);
    return null;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Checkout <onboarding@resend.dev>",
      to: [email],
      subject: `Your Checkout sign-in code: ${code}`,
      text: `Your sign-in code is ${code}. It works for ${CODE_MINUTES} minutes.\n\nIf you didn't ask for it, ignore this email.`,
    }),
  }).catch(() => null);
  return res?.ok ? null : "We couldn't send the email. Try again in a minute.";
}

/** Checks the code, creates the merchant on first sign-in, and starts the session. Returns an error or null. */
export async function verifySignInCode(email: string, code: string): Promise<string | null> {
  const row = await one<{ code_hash: string; attempts: number }>(
    "update email_codes set attempts = attempts + 1 where email = $1 and expires_at > now() returning code_hash, attempts",
    [email],
  );
  if (!row) return "This code expired. Ask for a new one.";
  if (row.attempts > MAX_ATTEMPTS) return "Too many tries. Ask for a new code.";
  const want = Buffer.from(row.code_hash);
  const got = Buffer.from(codeHash(email, code.replace(/\D/g, "")));
  if (want.length !== got.length || !timingSafeEqual(want, got)) return "That code isn't right.";
  await q("delete from email_codes where email = $1", [email]);

  await startSession(await ensureMerchant(email), false);
  return null;
}

async function ensureMerchant(email: string) {
  await q("insert into merchants (id, email) values ($1, $2) on conflict (email) do nothing", [newId("mer", 8), email]);
  const m = await one<{ id: string }>("select id from merchants where email = $1", [email]);
  return m!.id;
}

/** The session cookie: id.exp.mode.mac, where mode is "u" for an email sign-in and "d" for the demo button. */
async function startSession(id: string, demo: boolean) {
  const days = demo ? DEMO_DAYS : SESSION_DAYS;
  const exp = Math.floor(Date.now() / 1000) + days * 86400;
  const payload = `${id}.${exp}.${demo ? "d" : "u"}`;
  (await cookies()).set(COOKIE, `${payload}.${mac(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: days * 86400,
  });
}

/** The shared demo account (for hackathon judges): the merchant with DEMO_MERCHANT_EMAIL. Off when that isn't set. */
export const demoEmail = () => normalEmail(process.env.DEMO_MERCHANT_EMAIL);

/** Signs in to the demo account without an email code. Returns an error or null. */
export async function startDemoSession(): Promise<string | null> {
  const email = demoEmail();
  if (!email) return "The demo account isn't turned on here.";
  const id = await ensureMerchant(email);
  const name = process.env.DEMO_MERCHANT_NAME?.trim();
  if (name) await q("update merchants set name = coalesce(name, $2) where id = $1", [id, name.slice(0, 60)]);
  await startSession(id, true);
  return null;
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in merchant's id and whether it's a demo session, or null. Reads the cookie, so callers render at request time. */
async function readSession(): Promise<{ id: string; demo: boolean } | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 4) return null;
  const [id, exp, mode, sig] = parts;
  if (!id || !exp || (mode !== "u" && mode !== "d") || !sig) return null;
  const want = Buffer.from(mac(`${id}.${exp}.${mode}`));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  // A demo session only opens the current demo merchant, and ends as soon as the demo account is turned off.
  if (mode === "d") {
    const email = demoEmail();
    if (!email || !(await one("select 1 from merchants where id = $1 and email = $2", [id, email]))) return null;
  }
  return { id, demo: mode === "d" };
}

export async function sessionMerchantId(): Promise<string | null> {
  return (await readSession())?.id ?? null;
}

export function toMerchant(row: Record<string, unknown>, demo = false): Merchant {
  const s = (k: string) => (row[k] as string) ?? null;
  return {
    id: String(row.id),
    email: String(row.email),
    handle: s("handle"),
    name: s("name"),
    currency: isCurrency(row.currency) ? row.currency : "NGN",
    markup_pct: Number(row.markup_pct ?? 0),
    busha_recipient_id: s("busha_recipient_id"),
    bank_code: s("bank_code"),
    bank_name: s("bank_name"),
    bank_account_name: s("bank_account_name"),
    bank_account_last4: s("bank_account_last4"),
    demo,
  };
}

export async function getMerchant(id: string) {
  const row = await one("select * from merchants where id = $1", [id]);
  return row ? toMerchant(row) : null;
}

/** The signed-in merchant, or null. */
export async function currentMerchant() {
  const s = await readSession();
  if (!s) return null;
  const row = await one("select * from merchants where id = $1", [s.id]);
  if (!row) return null;
  const m = toMerchant(row, s.demo);
  return s.demo ? { ...m, email: "Demo account", bank_account_name: m.bank_account_name ? "Merchant's account" : null } : m;
}
