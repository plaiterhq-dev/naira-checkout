import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { isCurrency, type CurrencyCode } from "./currencies";
import { newId, one, q } from "./db";

/**
 * Merchants sign up and sign in with an email and password. No crypto wallet: merchants are paid in
 * naira to their bank. The session is a small signed cookie.
 */

const COOKIE = "ck_session";
const SESSION_DAYS = 14;
const MIN_PASSWORD = 8;
const MAX_FAILURES = 10;
const MAX_FAILURES_PER_IP = 50;
const DEMO_DAYS = 1;

export type Merchant = {
  id: string;
  email: string;
  handle: string | null;
  name: string | null;
  /** A line or two about the store for its storefront, or null for the default. */
  tagline: string | null;
  currency: CurrencyCode;
  markup_pct: number;
  busha_recipient_id: string | null;
  bank_code: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_last4: string | null;
  /** True when signed in through the shared demo button: bank and store settings are then read-only. */
  demo: boolean;
  /** An account from before passwords, signed in with its old session: it should set a password. */
  needs_password: boolean;
};

function secret() {
  const s = process.env.SESSION_SECRET || process.env.LINK_SECRET;
  if (!s) throw new Error("SESSION_SECRET is missing from .env");
  return s;
}
const key = () => createHmac("sha256", secret()).update("checkout-session-v2").digest();
const mac = (payload: string) => createHmac("sha256", key()).update(payload).digest("base64url");

export const normalEmail = (v: unknown) => {
  const e = typeof v === "string" ? v.trim().toLowerCase() : "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 200 ? e : null;
};

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/** A password hash stored as scrypt$salt$hash (base64url). */
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${(await scryptAsync(password, salt, 64)).toString("base64url")}`;
}
async function passwordMatches(password: string, stored: string | null) {
  const [kind, salt, hash] = (stored ?? "scrypt$AAAAAAAAAAAAAAAAAAAAAA$").split("$");
  // Unknown emails still pay for one hash, so the reply time doesn't show which emails have accounts.
  const got = await scryptAsync(password, Buffer.from(salt ?? "", "base64url"), 64);
  const want = Buffer.from(hash ?? "", "base64url");
  return kind === "scrypt" && stored !== null && want.length === got.length && timingSafeEqual(want, got);
}

/** Checks a new password: 8 to 200 characters. Returns an error or null. */
export const passwordProblem = (v: unknown) =>
  typeof v !== "string" || v.length < MIN_PASSWORD
    ? `Use at least ${MIN_PASSWORD} characters for your password.`
    : v.length > 200
      ? "That password is too long."
      : null;

/** Creates a merchant with an email and password and starts the session. Returns an error or null. */
export async function signUp(email: string, password: string): Promise<string | null> {
  const bad = passwordProblem(password);
  if (bad) return bad;
  if (email === demoEmail()) return "An account with this email already exists. Sign in instead.";
  const row = await one<{ id: string }>(
    "insert into merchants (id, email, password_hash) values ($1, $2, $3) on conflict (email) do nothing returning id",
    [newId("mer", 8), email, await hashPassword(password)],
  );
  if (!row) return "An account with this email already exists. Sign in instead.";
  await startSession(row.id, false);
  return null;
}

/**
 * Checks the email and password and starts the session. Returns an error or null.
 * Wrong tries are counted per email from one address (so a stranger can't lock the owner out) and per address
 * across all emails. The try is recorded before the check, so parallel requests can't slip past the limit.
 */
export async function signIn(email: string, password: string, ip: string): Promise<string | null> {
  const [tries] = await q<{ mine: number; ip: number }>(
    `with ins as (insert into sign_in_failures (email, ip) values ($1, $2) returning 1)
     select (select count(*)::int from sign_in_failures where email = $1 and ip = $2 and at > now() - interval '15 minutes') + 1 as mine,
            (select count(*)::int from sign_in_failures where ip = $2 and at > now() - interval '15 minutes') + 1 as ip`,
    [email, ip],
  );
  if (Math.random() < 0.02) await q("delete from sign_in_failures where at < now() - interval '1 day'");
  // Without a known address (only behind a proxy that doesn't send one) the per-address cap would lump everyone together.
  if (tries.mine > MAX_FAILURES || (ip !== "unknown" && tries.ip > MAX_FAILURES_PER_IP)) return "Too many tries. Wait 15 minutes and try again.";
  // The demo account only opens through its own button.
  const row =
    email === demoEmail() ? null : await one<{ id: string; password_hash: string | null }>("select id, password_hash from merchants where email = $1", [email]);
  const ok = await passwordMatches(password, row?.password_hash ?? null);
  if (!ok || !row) return "That email and password don't match an account.";
  await q("delete from sign_in_failures where email = $1 and ip = $2", [email, ip]);
  await startSession(row.id, false);
  return null;
}

/**
 * Accounts made before passwords (with emailed codes) have none. While such a merchant is still signed in,
 * they can set one here; the session they already have proves the email was theirs. Returns an error or null.
 */
export async function setFirstPassword(password: string): Promise<string | null> {
  const s = await readSession();
  if (!s || s.demo) return "Sign in first.";
  const bad = passwordProblem(password);
  if (bad) return bad;
  const row = await one("update merchants set password_hash = $2 where id = $1 and password_hash is null returning id", [s.id, await hashPassword(password)]);
  return row ? null : "This account already has a password.";
}

async function ensureMerchant(email: string) {
  await q("insert into merchants (id, email) values ($1, $2) on conflict (email) do nothing", [newId("mer", 8), email]);
  const m = await one<{ id: string }>("select id from merchants where email = $1", [email]);
  return m!.id;
}

/** The session cookie: id.exp.mode.mac, where mode is "u" for a password sign-in and "d" for the demo button. */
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

/**
 * Whether new accounts can be made. Only in local development (`next dev`) or with SIGNUPS_OPEN=1: closed by default
 * anywhere else, since the hosted site runs on real payments and is a hackathon demo.
 */
export const signupsOpen = () => process.env.SIGNUPS_OPEN === "1" || process.env.NODE_ENV === "development";

/**
 * A checkout made in the shared demo account's dashboard (a link, or anything but its store's own products). These
 * never get a payment address, so nobody can be talked into paying one.
 */
export const isDemoCheckout = (c: { source: string }, merchantEmail?: string | null) =>
  c.source !== "store" && !!merchantEmail && merchantEmail === demoEmail();

/** The shared demo account (for hackathon judges): the merchant with DEMO_MERCHANT_EMAIL. Off when that isn't set. */
export const demoEmail = () => normalEmail(process.env.DEMO_MERCHANT_EMAIL);

/** Signs in to the demo account without a password. Returns an error or null. */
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
  } else if (demoEmail() && (await one("select 1 from merchants where id = $1 and email = $2", [id, demoEmail()]))) {
    // The demo merchant is only ever opened read-only, through its own button.
    return null;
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
    tagline: s("tagline"),
    currency: isCurrency(row.currency) ? row.currency : "NGN",
    markup_pct: Number(row.markup_pct ?? 0),
    busha_recipient_id: s("busha_recipient_id"),
    bank_code: s("bank_code"),
    bank_name: s("bank_name"),
    bank_account_name: s("bank_account_name"),
    bank_account_last4: s("bank_account_last4"),
    demo,
    needs_password: !demo && "password_hash" in row && !row.password_hash,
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
