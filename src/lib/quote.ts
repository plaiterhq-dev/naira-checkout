/** Pure quote maths, shared by server and client. */

export type Markup = { enabled: boolean; pct: number };

export const MARKUP_MAX_PCT = 25;
export const QUOTE_TTL_SECONDS = 10 * 60;

export function clampMarkup(m: Markup): Markup {
  const pct = Number.isFinite(m.pct) ? Math.min(Math.max(m.pct, 0), MARKUP_MAX_PCT) : 0;
  return { enabled: Boolean(m.enabled), pct: Math.round(pct * 100) / 100 };
}

export type QuoteMaths = {
  priceNgn: number;
  ngnPerUsdc: number;
  markupPct: number; // 0 when markup is off
  baseUsdc: number; // price at the Coingecko rate
  markupUsdc: number;
  totalUsdc: number; // what the buyer pays, in USDC (6 decimals)
};

export function computeQuote(priceNgn: number, ngnPerUsdc: number, markup: Markup): QuoteMaths {
  const m = clampMarkup(markup);
  const markupPct = m.enabled ? m.pct : 0;
  const baseUsdc = priceNgn / ngnPerUsdc;
  const totalUsdc = Math.ceil(baseUsdc * (1 + markupPct / 100) * 1e6) / 1e6;
  return {
    priceNgn,
    ngnPerUsdc,
    markupPct,
    baseUsdc,
    markupUsdc: totalUsdc - baseUsdc,
    totalUsdc,
  };
}

export const formatNgn = (n: number, decimals = 2) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);

export const formatUsdc = (n: number, exact = false) =>
  `${new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: exact ? 6 : 2 }).format(n)} USDC`;

/** Token amounts: whole numbers when large, more decimals when small. */
export function formatToken(n: number) {
  const opts: Intl.NumberFormatOptions =
    n >= 1000
      ? { maximumFractionDigits: 0 }
      : n >= 1
        ? { maximumFractionDigits: 4 }
        : { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat("en-US", opts).format(n);
}
