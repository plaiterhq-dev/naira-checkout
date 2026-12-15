import "server-only";
import { io } from "next/cache";

/**
 * One tiny query function over Postgres.
 * Production: Neon over HTTP (DATABASE_URL). Local development: PGlite, a real Postgres
 * running in-process and saved under .data/, so nothing needs installing to run the app.
 */

type Row = Record<string, unknown>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

/** Splits the schema into statements on ";", keeping $$-quoted blocks (like the column renames) whole. */
function statements(sql: string) {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (const part of sql.split(/(\$\$|;)/)) {
    if (part === "$$") quoted = !quoted;
    if (part === ";" && !quoted) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else cur += part;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const SCHEMA = `
create table if not exists merchants (
  id text primary key,
  email text not null unique,
  handle text unique,
  name text,
  currency text not null default 'NGN',
  markup_pct numeric not null default 0,
  partner_recipient_id text,
  bank_code text,
  bank_name text,
  bank_account_name text,
  bank_account_last4 text,
  created_at timestamptz not null default now()
);

create table if not exists email_codes (
  email text primary key,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null
);

create table if not exists products (
  id text primary key,
  merchant text not null references merchants(id),
  title text not null,
  description text not null default '',
  price numeric not null,
  currency text not null,
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists checkouts (
  id text primary key,
  merchant text not null references merchants(id),
  product_id text,
  title text not null,
  amount numeric not null,
  currency text not null,
  markup_pct numeric not null default 0,
  status text not null default 'open',
  amount_ngn numeric,
  asset text,
  paid_amount numeric,
  rate_ngn numeric,
  market_rate_ngn numeric,
  signature text,
  payer text,
  deposit_id text,
  client_reference text,
  success_url text,
  metadata jsonb,
  source text not null default 'link',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  settled_at timestamptz
);
create index if not exists checkouts_merchant on checkouts(merchant, created_at desc);
create index if not exists checkouts_status on checkouts(status);

create table if not exists deposits (
  id text primary key,
  checkout_id text not null references checkouts(id),
  partner_ref text not null unique,
  asset text not null,
  network text not null,
  address text not null,
  amount numeric not null,
  amount_ngn numeric not null,
  rate_ngn numeric not null,
  market_rate_ngn numeric not null,
  status text not null default 'pending',
  seen_signature text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deposits_checkout on deposits(checkout_id, created_at desc);
create index if not exists deposits_open on deposits(status, expires_at);

create table if not exists api_keys (
  id text primary key,
  merchant text not null references merchants(id),
  prefix text not null,
  hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table if not exists webhook_endpoints (
  id text primary key,
  merchant text not null references merchants(id),
  url text not null,
  secret text not null,
  created_at timestamptz not null default now(),
  disabled_at timestamptz
);

create table if not exists webhook_deliveries (
  id text primary key,
  endpoint_id text not null references webhook_endpoints(id),
  checkout_id text not null,
  event text not null,
  status_code integer,
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);

create table if not exists payouts (
  id text primary key,
  merchant text not null references merchants(id),
  checkout_id text,
  amount_ngn numeric,
  status text not null,
  partner_transfer_id text unique,
  detail jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Provider-neutral column names (older databases used the partner's name). Safe to run on every start,
-- and by two cold starts at once: a column that is already renamed is skipped.
do $$ begin
  begin alter table merchants rename column busha_recipient_id to partner_recipient_id; exception when undefined_column then null; end;
  begin alter table deposits rename column busha_id to partner_ref; exception when undefined_column then null; end;
  begin alter table payouts rename column busha_transfer_id to partner_transfer_id; exception when undefined_column then null; end;
end $$;
update payouts p set checkout_id = p.checkout_id || ':dup:' || p.id
  where p.checkout_id is not null and p.checkout_id not like '%:dup:%' and exists (
    select 1 from payouts o where o.checkout_id = p.checkout_id and o.id <> p.id
      and ((o.partner_transfer_id is not null and p.partner_transfer_id is null)
        or ((o.partner_transfer_id is null) = (p.partner_transfer_id is null) and o.created_at < p.created_at)
        or ((o.partner_transfer_id is null) = (p.partner_transfer_id is null) and o.created_at = p.created_at and o.id < p.id)));
create unique index if not exists payouts_checkout on payouts(checkout_id);
alter table deposits add column if not exists seen_payer text;
alter table merchants add column if not exists password_hash text;
-- A line or two about the store, shown in its storefront's hero.
alter table merchants add column if not exists tagline text;
create table if not exists sign_in_failures (
  email text not null,
  at timestamptz not null default now()
);
alter table sign_in_failures add column if not exists ip text not null default '';
drop index if exists sign_in_failures_email;
create index if not exists sign_in_failures_email_ip on sign_in_failures(email, ip, at);
create index if not exists sign_in_failures_ip on sign_in_failures(ip, at);
create index if not exists sign_in_failures_at on sign_in_failures(at);

-- Buyer help (src/lib/help.ts): article passages for full-text search, and a request log for rate limits.
create table if not exists help_passages (
  id text primary key,
  title text not null,
  body text not null,
  tsv tsvector not null
);
create index if not exists help_passages_tsv on help_passages using gin(tsv);
create table if not exists help_meta (key text primary key, value text not null);
create table if not exists help_requests (ip text not null, at timestamptz not null default now());
create index if not exists help_requests_ip on help_requests(ip, at);
create index if not exists help_requests_at on help_requests(at);
`;

let ready: Promise<Runner> | null = null;

async function connect(): Promise<Runner> {
  let run: Runner;
  if (process.env.DATABASE_URL) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(process.env.DATABASE_URL);
    run = async (text, params = []) => (await sql.query(text, params)) as Row[];
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const g = globalThis as { __pglite?: InstanceType<typeof PGlite> };
    const dir = process.env.PGLITE_DIR || "./.data/pglite";
    if (!g.__pglite) {
      const { mkdirSync } = await import("node:fs");
      const { dirname } = await import("node:path");
      mkdirSync(dirname(dir), { recursive: true }); // PGlite creates only the last folder itself
      g.__pglite = new PGlite(dir);
    }
    const db = g.__pglite;
    run = async (text, params = []) => (await db.query<Row>(text, params)).rows;
  }
  for (const stmt of statements(SCHEMA)) await run(stmt);
  return run;
}

/** Run one statement with $1, $2 … parameters and get its rows. */
export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  await io(); // database reads happen per request, never in a prerendered shell
  ready ??= connect().catch((e) => {
    ready = null;
    delete (globalThis as { __pglite?: unknown }).__pglite; // retry with a fresh handle next time
    throw e;
  });
  const run = await ready;
  return (await run(text, params)) as T[];
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}

/** Short random ids with a readable prefix, like chk_4f9a… */
export function newId(prefix: string, bytes = 12) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return `${prefix}_${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}
