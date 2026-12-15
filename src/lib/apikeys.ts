import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { newId, one, q } from "./db";
import { getMerchant, type Merchant } from "./session";

/** Keys say whether money is real: sk_test_ against the partner's sandbox, sk_live_ against production. */
export const keyMode = () => {
  const url = process.env.PARTNER_BASE_URL;
  return !url || url.includes("sandbox") ? "test" : "live";
};

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Makes a secret key. Only its hash is stored, so the full key is shown to the merchant once. */
export async function createApiKey(merchant: string) {
  const secret = `sk_${keyMode()}_${randomBytes(24).toString("base64url")}`;
  const id = newId("key", 8);
  const prefix = `${secret.slice(0, 12)}…${secret.slice(-4)}`;
  await q("insert into api_keys (id, merchant, prefix, hash) values ($1,$2,$3,$4)", [id, merchant, prefix, sha(secret)]);
  return { id, secret, prefix };
}

export async function listApiKeys(merchant: string) {
  const rows = await q("select id, prefix, created_at, last_used_at from api_keys where merchant = $1 and revoked_at is null order by created_at desc", [
    merchant,
  ]);
  return rows.map((r) => ({
    id: String(r.id),
    prefix: String(r.prefix),
    created_at: new Date(r.created_at as string).toISOString(),
    last_used_at: r.last_used_at ? new Date(r.last_used_at as string).toISOString() : null,
  }));
}

export async function revokeApiKey(id: string, merchant: string) {
  return Boolean(await one("update api_keys set revoked_at = now() where id = $1 and merchant = $2 and revoked_at is null returning id", [id, merchant]));
}

/** Reads "Authorization: Bearer sk_…" and returns the key's merchant, or an error response. */
export async function apiMerchant(req: Request): Promise<Merchant | Response> {
  const m = /^Bearer\s+(sk_(?:test|live)_[A-Za-z0-9_-]{20,})$/.exec(req.headers.get("authorization") ?? "");
  if (!m) return apiError(401, "missing_key", "Send your secret key as: Authorization: Bearer sk_…");
  const row = await one("update api_keys set last_used_at = now() where hash = $1 and revoked_at is null returning merchant", [sha(m[1])]);
  if (!row) return apiError(401, "invalid_key", "This key doesn't exist or was revoked.");
  if (!m[1].startsWith(`sk_${keyMode()}_`)) {
    return apiError(401, "wrong_mode", `This server runs in ${keyMode()} mode; use an sk_${keyMode()}_ key.`);
  }
  const merchant = await getMerchant(String(row.merchant));
  return merchant ?? apiError(401, "invalid_key", "This key's account no longer exists.");
}

export const apiError = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });
