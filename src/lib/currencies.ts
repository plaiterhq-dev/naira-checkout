/** Shared by server and client: the currencies a merchant can price in, and the coins a buyer can pay with. */

export const CURRENCIES = {
  NGN: { symbol: "₦", name: "Nigerian naira", cg: "ngn", locale: "en-NG" },
  USD: { symbol: "$", name: "US dollar", cg: "usd", locale: "en-US" },
  GBP: { symbol: "£", name: "British pound", cg: "gbp", locale: "en-GB" },
  EUR: { symbol: "€", name: "Euro", cg: "eur", locale: "en-IE" },
  ZAR: { symbol: "R", name: "South African rand", cg: "zar", locale: "en-ZA" },
} as const;
export type CurrencyCode = keyof typeof CURRENCIES;
export const isCurrency = (c: unknown): c is CurrencyCode => typeof c === "string" && Object.hasOwn(CURRENCIES, c);

export const ASSETS = {
  USDC: { name: "USD Coin", cg: "usd-coin", decimals: 6, stable: true },
  USDT: { name: "Tether", cg: "tether", decimals: 6, stable: true },
  SOL: { name: "Solana", cg: "solana", decimals: 9, stable: false },
} as const;
export type AssetCode = keyof typeof ASSETS;
export const ASSET_CODES = Object.keys(ASSETS) as AssetCode[];
export const isAsset = (a: unknown): a is AssetCode => typeof a === "string" && Object.hasOwn(ASSETS, a);

/** A stablecoin trading outside this band on Coingecko is paused at checkout. */
export const PEG_BAND = { min: 0.99, max: 1.01 };

export function formatMoney(n: number, currency: CurrencyCode, decimals = 2) {
  const c = CURRENCIES[currency];
  return `${c.symbol}${new Intl.NumberFormat(c.locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n)}`;
}

/**
 * The amount to send for a deposit: the partner's quote rounded UP to the coin's smallest unit, so a buyer who
 * sends exactly what's shown never sends less than asked. Used for the screen, the QR code and wallet payments.
 */
export function payableAmount(n: number, asset: AssetCode) {
  if (!Number.isFinite(n) || n <= 0) return n; // never expected; left as is rather than failing the page
  const unit = 10 ** ASSETS[asset].decimals;
  return Math.ceil(Math.round(n * unit * 1000) / 1000) / unit; // the inner round drops float noise like 2.0000000001
}

/** The payable amount as plain decimal text (never "1e-7"), for the QR code, copying and wallets. */
export function payableText(n: number, asset: AssetCode) {
  return payableAmount(n, asset).toFixed(ASSETS[asset].decimals).replace(/\.?0+$/, "");
}

/** A deposit amount in full, to the coin's smallest unit, for the buyer to send. */
export function formatPayable(n: number, asset: AssetCode) {
  return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: ASSETS[asset].decimals }).format(payableAmount(n, asset))} ${asset}`;
}

/** Coin amounts: up to the coin's useful precision, trailing zeros trimmed. */
export function formatAsset(n: number, asset: AssetCode) {
  const max = asset === "SOL" ? 6 : 2;
  return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: asset === "SOL" ? 0 : 2, maximumFractionDigits: max }).format(n)} ${asset}`;
}

/** Whole amounts for tight spaces: 950,000 stays as is, 1,250,000 becomes 1.3m. */
export function shortAmount(v: number) {
  if (Math.abs(v) >= 1_000_000) return `${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 1 }).format(v / 1_000_000)}m`;
  return new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 }).format(v);
}
