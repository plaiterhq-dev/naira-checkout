import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { AssetCode } from "./currencies";

/**
 * Busha: turns the buyer's crypto into naira and pays merchants' banks.
 * Docs: https://docs.busha.io (OpenAPI: github.com/bushaHQ/openapi). Sandbox: https://api.sandbox.busha.so
 * The platform has one Busha business account; every checkout gets its own Busha payment request,
 * which hands out a temporary deposit address on Solana with an expiry.
 */

const base = () => (process.env.BUSHA_BASE_URL || "https://api.sandbox.busha.so").replace(/\/$/, "");
export const bushaConfigured = () => Boolean(process.env.BUSHA_SECRET_KEY && process.env.BUSHA_PUBLIC_KEY);

/** Busha's currency code and Solana network name for each coin we take. Network names: check GET /v1/currencies. */
export const BUSHA_ASSETS: Record<AssetCode, { currency: string; network: string }> = {
  USDC: { currency: "USDC", network: process.env.BUSHA_NETWORK_USDC || "SOL" },
  USDT: { currency: "USDT", network: process.env.BUSHA_NETWORK_USDT || "SOL" },
  SOL: { currency: "SOL", network: process.env.BUSHA_NETWORK_SOL || "SOL" },
};

export class BushaError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "BushaError";
  }
}

let authStyle: "raw" | "base64" = process.env.BUSHA_AUTH_BASE64 === "1" ? "base64" : "raw";

/**
 * Calls Busha. Most endpoints take the secret key as a Bearer token; payment requests (the temporary
 * deposit addresses) take the public key in X-BU-PUBLIC-KEY instead, per Busha's payment-request guide.
 */
async function call<T>(method: string, path: string, body?: unknown, extra: Record<string, string> = {}, key: "secret" | "public" = "secret"): Promise<T> {
  const secret = process.env.BUSHA_SECRET_KEY;
  const pub = process.env.BUSHA_PUBLIC_KEY;
  if (key === "public" && !pub) throw new BushaError("Busha isn't set up: add BUSHA_PUBLIC_KEY to .env", 503);
  if (key === "secret" && !secret) throw new BushaError("Busha isn't set up: add BUSHA_SECRET_KEY to .env", 503);
  const send = (style: "raw" | "base64") =>
    fetch(`${base()}${path}`, {
      method,
      headers: {
        ...(key === "public"
          ? { "X-BU-PUBLIC-KEY": pub! }
          : { authorization: `Bearer ${style === "raw" ? secret : Buffer.from(secret!).toString("base64")}` }),
        "content-type": "application/json",
        accept: "application/json",
        ...(process.env.BUSHA_PROFILE_ID ? { "X-BU-PROFILE-ID": process.env.BUSHA_PROFILE_ID } : {}),
        ...extra,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
  let res = await send(authStyle);
  // The docs show both a raw and a base64-encoded secret; learn which one this account takes.
  if (key === "secret" && res.status === 401 && !process.env.BUSHA_AUTH_BASE64) {
    const other = authStyle === "raw" ? "base64" : "raw";
    const retry = await send(other);
    if (retry.status !== 401) {
      authStyle = other;
      res = retry;
    }
  }
  const json = (await res.json().catch(() => null)) as { status?: string; message?: string; data?: T; error?: { name?: string; message?: string } } | null;
  if (!res.ok || json?.status === "error") {
    if (json?.error?.name === "level_upgrade_required")
      throw new BushaError("Busha needs this account verified to a higher level before it can make payment addresses.", 503);
    throw new BushaError(json?.error?.message || json?.message || `Busha answered ${res.status}`, res.status);
  }
  return json?.data as T;
}

/**
 * A Busha transfer. For a deposit, pay_in holds the temporary address the buyer sends to and when it expires.
 * Statuses (Busha docs, transfer-status): pending, processing, funds_received, funds_converted, completed, failed, cancelled.
 */
export type BushaTransfer = {
  id: string;
  status: string;
  reference?: string;
  quote_id?: string;
  source_amount?: string;
  source_currency?: string;
  target_amount?: string;
  target_currency?: string;
  rate?: { rate?: string };
  pay_in?: { type?: string; address?: string; network?: string; memo?: string | null; expires_at?: string };
  expires_at?: string;
};

type BushaQuote = { id: string; source_amount: string; target_amount: string; rate?: { rate?: string }; expires_at: string };

/**
 * A temporary deposit address for one checkout, the way Busha's crypto-to-fiat guide does it: a quote that sells
 * the coin for the merchant's naira price, paid in to an address, then a transfer from that quote, which returns
 * the address. The naira lands in the platform's Busha balance when the deposit confirms.
 */
export async function createDepositAddress(o: { asset: AssetCode; targetNgn: number; reference: string }) {
  const a = BUSHA_ASSETS[o.asset];
  const quote = await call<BushaQuote>("POST", "/v1/quotes", {
    source_currency: a.currency,
    target_currency: "NGN",
    target_amount: o.targetNgn.toFixed(2),
    pay_in: { type: "address", network: a.network },
    reference: o.reference,
  });
  const t = await call<BushaTransfer>("POST", "/v1/transfers", { quote_id: quote.id });
  return {
    transferId: t.id,
    status: t.status,
    address: t.pay_in?.address ?? null,
    network: t.pay_in?.network ?? a.network,
    expiresAt: t.pay_in?.expires_at ?? t.expires_at ?? null,
    sourceAmount: Number(t.source_amount ?? quote.source_amount),
    targetAmount: Number(t.target_amount ?? quote.target_amount),
  };
}

export type BushaBank = { name: string; code: string; currency: string };
export const listBanks = () => call<BushaBank[]>("GET", "/v1/banks?currency=NGN&country=NG");

/** Looks up the name on a Nigerian bank account, so the merchant can confirm it's theirs. */
export const resolveBankAccount = (bankCode: string, accountNumber: string) =>
  call<{ account_name: string; bank_name?: string; bank_code?: string; account_number: string }>("POST", "/v1/recipients/resolve-bank-account", {
    currency_id: "NGN",
    country_id: "NG",
    channel: "bank_transfer",
    bank_code: bankCode,
    account_number: accountNumber,
  });

export const createBankRecipient = (o: { bankCode: string; bankName: string; accountNumber: string; accountName: string; email: string }) =>
  call<{ id: string }>(
    "POST",
    "/v1/recipients",
    {
      type: "ngn_bank",
      currency: "NGN",
      country_code: "NG",
      bank_code: o.bankCode,
      bank_name: o.bankName,
      account_number: o.accountNumber,
      account_name: o.accountName,
      email: o.email,
    },
    { "X-BU-Version": "2025-07-11" },
  );

/** Pays naira from the platform's Busha balance to a merchant's bank: a quote, then a transfer. */
export async function payoutToBank(o: { recipientId: string; amountNgn: number; reference: string }) {
  const quote = await call<{ id: string }>("POST", "/v1/quotes", {
    source_currency: "NGN",
    target_currency: "NGN",
    target_amount: o.amountNgn.toFixed(2),
    reference: o.reference,
    pay_out: { type: "bank_transfer", recipient_id: o.recipientId },
  });
  return call<BushaTransfer>("POST", "/v1/transfers", { quote_id: quote.id });
}

export const getTransfer = (id: string) => call<BushaTransfer>("GET", `/v1/transfers/${id}`);

/** Busha signs webhooks with x-bu-signature: base64 HMAC-SHA256 of the raw body, keyed with the webhook secret. */
export function verifyBushaSignature(rawBody: string, header: string | null) {
  const secret = process.env.BUSHA_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const want = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("base64"));
  const got = Buffer.from(header);
  return want.length === got.length && timingSafeEqual(want, got);
}
