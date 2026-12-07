import "server-only";
import { getNgnRate, getSolanaTokenInfo } from "./coingecko";
import { createHash, timingSafeEqual } from "node:crypto";
import { decodeLink, sign, type LinkTerms } from "./link";
import { computeQuote, QUOTE_TTL_SECONDS, type QuoteMaths } from "./quote";
import { getHoldings, USDC_MINT } from "./solana";

export type Quote = QuoteMaths & { rateUpdatedAt: number; quotedAt: number; expiresAt: number; sig: string };

/** Short public id for a link: goes in the memo instead of the seller's item text. */
export const linkId = (token: string) => createHash("sha256").update(token).digest("hex").slice(0, 16);

const quotePayload = (token: string, q: Omit<Quote, "sig">) =>
  ["q1", linkId(token), q.totalUsdc, q.ngnPerUsdc, q.rateUpdatedAt, q.quotedAt, q.expiresAt].join("|");

/**
 * Check a quote the buyer was shown: signed by us, for this link, not expired.
 * This is what lets the 10-minute rate hold even if Coingecko's rate moves meanwhile.
 */
export function verifyQuote(token: string, q: Quote): LinkTerms | string {
  const terms = decodeLink(token);
  if (!terms) return "This payment link isn't valid.";
  const want = sign(quotePayload(token, q));
  const got = Buffer.from(String(q.sig ?? ""), "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return "This quote wasn't issued for this link.";
  if (Math.floor(Date.now() / 1000) > q.expiresAt) return "This rate has expired. Get a new rate and try again.";
  const expected = computeQuote(terms.priceNgn, q.ngnPerUsdc, terms.markup);
  if (Math.abs(expected.totalUsdc - q.totalUsdc) > 1e-6) return "This quote doesn't match the link.";
  return terms;
}

export async function quoteForLink(token: string): Promise<{ terms: LinkTerms; quote: Quote } | null> {
  const terms = decodeLink(token);
  if (!terms) return null;
  const rate = await getNgnRate();
  const now = Math.floor(Date.now() / 1000);
  const q = {
    ...computeQuote(terms.priceNgn, rate.ngnPerUsdc, terms.markup),
    rateUpdatedAt: rate.updatedAt,
    quotedAt: now,
    expiresAt: now + QUOTE_TTL_SECONDS,
  };
  return { terms, quote: { ...q, sig: sign(quotePayload(token, q)).toString("base64url") } };
}

/** Liquidity rules, shown to buyers so the filter isn't a black box. */
export const RULES = {
  minReserveUsd: 10_000,
  minVolume24hUsd: 1_000,
  /** Pool liquidity must be at least this many times the payment. */
  reserveMultiple: 20,
  /** Extra kept back for price movement and swap slippage when checking "enough". */
  swapBuffer: 0.03,
};

export type PayOption = {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  decimals: number;
  amount: number; // held
  usd: number; // Coingecko price
  valueNgn: number; // holding value in naira
  needAmount: number; // tokens needed for this payment, at the Coingecko price
  enough: boolean;
};

export type HiddenToken = { mint: string; symbol: string | null; reason: "no market" | "too little liquidity" };

export async function payOptions(owner: string, quote: Quote) {
  const holdings = await getHoldings(owner);
  const info = await getSolanaTokenInfo(holdings.map((h) => h.mint));
  const paymentUsd = quote.totalUsdc; // USDC ≈ USD for these thresholds

  const options: PayOption[] = [];
  const hidden: HiddenToken[] = [];

  for (const h of holdings) {
    // USDC is the payout token, so it always counts at $1 (also covers a devnet test USDC Coingecko doesn't list).
    const t =
      info[h.mint] ??
      (h.mint === USDC_MINT
        ? { name: "USD Coin", symbol: "USDC", image: null, decimals: 6, usd: 1, reserveUsd: 0, volume24hUsd: 0 }
        : undefined);
    if (!t || !(t.usd > 0)) {
      if (h.amount > 0) hidden.push({ mint: h.mint, symbol: null, reason: "no market" });
      continue;
    }
    const isUsdc = h.mint === USDC_MINT;
    const thin =
      !isUsdc &&
      (t.reserveUsd < RULES.minReserveUsd ||
        t.volume24hUsd < RULES.minVolume24hUsd ||
        t.reserveUsd < paymentUsd * RULES.reserveMultiple);
    if (thin) {
      hidden.push({ mint: h.mint, symbol: t.symbol, reason: "too little liquidity" });
      continue;
    }
    const needAmount = isUsdc ? quote.totalUsdc : (paymentUsd * (1 + RULES.swapBuffer)) / t.usd;
    options.push({
      mint: h.mint,
      symbol: t.symbol,
      name: t.name,
      image: t.image,
      decimals: h.decimals,
      amount: h.amount,
      usd: t.usd,
      valueNgn: h.amount * t.usd * quote.ngnPerUsdc,
      needAmount,
      enough: h.amount >= needAmount,
    });
  }

  options.sort((a, b) =>
    a.mint === USDC_MINT ? -1 : b.mint === USDC_MINT ? 1 : Number(b.enough) - Number(a.enough) || b.valueNgn - a.valueNgn,
  );
  return { options, hidden };
}
