/** Shared by server and client: the currencies a merchant can price in, and the coins a buyer can pay with. */

export const CURRENCIES = {
  NGN: { symbol: "₦", name: "Nigerian naira", cg: "ngn", locale: "en-NG" },
  USD: { symbol: "$", name: "US dollar", cg: "usd", locale: "en-US" },
  GBP: { symbol: "£", name: "British pound", cg: "gbp", locale: "en-GB" },
  EUR: { symbol: "€", name: "Euro", cg: "eur", locale: "en-IE" },
  ZAR: { symbol: "R", name: "South African rand", cg: "zar", locale: "en-ZA" },
} as const;
export type CurrencyCode = keyof typeof CURRENCIES;
export const isCurrency = (c: unknown): c is CurrencyCode => typeof c === "string" && c in CURRENCIES;

export const ASSETS = {
  USDC: { name: "USD Coin", cg: "usd-coin", decimals: 6, stable: true },
  USDT: { name: "Tether", cg: "tether", decimals: 6, stable: true },
  SOL: { name: "Solana", cg: "solana", decimals: 9, stable: false },
} as const;
export type AssetCode = keyof typeof ASSETS;
export const ASSET_CODES = Object.keys(ASSETS) as AssetCode[];
export const isAsset = (a: unknown): a is AssetCode => typeof a === "string" && a in ASSETS;

/** A stablecoin trading outside this band on Coingecko is paused at checkout. */
export const PEG_BAND = { min: 0.99, max: 1.01 };

export function formatMoney(n: number, currency: CurrencyCode, decimals = 2) {
  const c = CURRENCIES[currency];
  return `${c.symbol}${new Intl.NumberFormat(c.locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n)}`;
}

/** Coin amounts: up to the coin's useful precision, trailing zeros trimmed. */
export function formatAsset(n: number, asset: AssetCode) {
  const max = asset === "SOL" ? 6 : 2;
  return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: asset === "SOL" ? 0 : 2, maximumFractionDigits: max }).format(n)} ${asset}`;
}
