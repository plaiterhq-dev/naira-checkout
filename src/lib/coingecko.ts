import "server-only";
import { ASSETS, CURRENCIES, type AssetCode, type CurrencyCode } from "./currencies";

// Paid plans use the pro host; free Demo keys (COINGECKO_PLAN=demo) use the public one.
const demo = () => process.env.COINGECKO_PLAN === "demo";

async function cg<T>(path: string, revalidate = 30): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is missing from .env");
  const base = demo() ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3";
  const res = await fetch(`${base}${path}`, {
    headers: { [demo() ? "x-cg-demo-api-key" : "x-cg-pro-api-key"]: key, accept: "application/json" },
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`Coingecko ${res.status} on ${path.split("?")[0]}`);
  return res.json() as Promise<T>;
}

export type AssetPrice = {
  /** Price of one coin in the merchant's currency. */
  fiat: number;
  /** Price of one coin in US dollars (for the stablecoin peg check). */
  usd: number;
  /** Unix seconds when Coingecko last updated it. */
  updatedAt: number;
};

/** USDC, USDT and SOL priced in one currency, in a single Coingecko call. */
export async function getAssetPrices(currency: CurrencyCode): Promise<Record<AssetCode, AssetPrice>> {
  const ids = Object.values(ASSETS).map((a) => a.cg).join(",");
  const vs = CURRENCIES[currency].cg;
  const data = await cg<Record<string, Record<string, number>>>(
    `/simple/price?ids=${ids}&vs_currencies=${vs === "usd" ? "usd" : `${vs},usd`}&include_last_updated_at=true`,
  );
  const out = {} as Record<AssetCode, AssetPrice>;
  for (const [code, a] of Object.entries(ASSETS) as [AssetCode, (typeof ASSETS)[AssetCode]][]) {
    const r = data[a.cg];
    if (!r?.[vs] || !r.usd) throw new Error(`Coingecko returned no ${code} price in ${currency}`);
    out[code] = { fiat: r[vs], usd: r.usd, updatedAt: r.last_updated_at };
  }
  return out;
}

/** Coin logos from Coingecko, for the coin picker. Cached for a day. */
export async function getAssetImages(): Promise<Record<AssetCode, string | null>> {
  const ids = Object.values(ASSETS).map((a) => a.cg).join(",");
  const rows = await cg<{ id: string; image: string }[]>(`/coins/markets?vs_currency=usd&ids=${ids}`, 86400).catch(() => []);
  const out = {} as Record<AssetCode, string | null>;
  for (const [code, a] of Object.entries(ASSETS) as [AssetCode, (typeof ASSETS)[AssetCode]][]) {
    out[code] = rows.find((r) => r.id === a.cg)?.image ?? null;
  }
  return out;
}

/** Price history of a coin in a currency, from Coingecko's market chart. Cached for 10 minutes. */
export async function getPriceHistory(asset: AssetCode, currency: CurrencyCode, days = 90): Promise<[number, number][]> {
  const data = await cg<{ prices: [number, number][] }>(
    `/coins/${ASSETS[asset].cg}/market_chart?vs_currency=${currency.toLowerCase()}&days=${days}`,
    600,
  );
  return data.prices;
}

/** What one USDC costs in each currency we support, from Coingecko: used to show prices in a buyer's own currency. */
export async function getUsdcRates(): Promise<{ rates: Record<CurrencyCode, number>; updatedAt: number }> {
  const vs = Object.values(CURRENCIES).map((c) => c.cg).join(",");
  const data = await cg<Record<string, Record<string, number>>>(`/simple/price?ids=usd-coin&vs_currencies=${vs}&include_last_updated_at=true`, 300);
  const r = data["usd-coin"] ?? {};
  const rates = {} as Record<CurrencyCode, number>;
  for (const [code, c] of Object.entries(CURRENCIES) as [CurrencyCode, (typeof CURRENCIES)[CurrencyCode]][]) {
    if (!r[c.cg]) throw new Error(`Coingecko returned no USDC price in ${code}`);
    rates[code] = r[c.cg];
  }
  return { rates, updatedAt: r.last_updated_at ?? 0 };
}
