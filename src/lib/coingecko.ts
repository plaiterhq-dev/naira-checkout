import "server-only";

const BASE = "https://pro-api.coingecko.com/api/v3";

async function cg<T>(path: string, revalidate = 30): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is missing from .env");
  const res = await fetch(`${BASE}${path}`, {
    headers: { "x-cg-pro-api-key": key, accept: "application/json" },
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`Coingecko ${res.status} on ${path.split("?")[0]}`);
  return res.json() as Promise<T>;
}

export type NgnRate = {
  /** Naira for one USDC, from Coingecko. */
  ngnPerUsdc: number;
  /** Unix seconds when Coingecko last updated the price. */
  updatedAt: number;
};

export async function getNgnRate(): Promise<NgnRate> {
  const data = await cg<{ "usd-coin": { ngn: number; last_updated_at: number } }>(
    "/simple/price?ids=usd-coin&vs_currencies=ngn&include_last_updated_at=true",
  );
  const r = data["usd-coin"];
  if (!r?.ngn) throw new Error("Coingecko returned no naira rate");
  return { ngnPerUsdc: r.ngn, updatedAt: r.last_updated_at };
}

export type TokenMarket = { usd: number; reserveUsd: number; volume24hUsd: number };

/** Prices for Solana token mints, long-tail tokens included (Coingecko onchain data). */
export async function getSolanaTokenPrices(mints: string[]): Promise<Record<string, TokenMarket>> {
  const out: Record<string, TokenMarket> = {};
  for (let i = 0; i < mints.length; i += 30) {
    const chunk = mints.slice(i, i + 30);
    const data = await cg<{
      data: {
        attributes: {
          token_prices: Record<string, string | null>;
          total_reserve_in_usd?: Record<string, string | null>;
          h24_volume_usd?: Record<string, string | null>;
        };
      };
    }>(
      `/onchain/simple/networks/solana/token_price/${chunk.join(",")}?include_total_reserve_in_usd=true&include_24hr_vol=true`,
    );
    const a = data.data.attributes;
    for (const [mint, price] of Object.entries(a.token_prices)) {
      if (!price) continue;
      out[mint] = {
        usd: Number(price),
        reserveUsd: Number(a.total_reserve_in_usd?.[mint] ?? 0),
        volume24hUsd: Number(a.h24_volume_usd?.[mint] ?? 0),
      };
    }
  }
  return out;
}

export type TokenInfo = TokenMarket & { name: string; symbol: string; image: string | null; decimals: number };

/** Name, logo, price, liquidity and volume for Solana mints, from Coingecko onchain data. */
export async function getSolanaTokenInfo(mints: string[]): Promise<Record<string, TokenInfo>> {
  const out: Record<string, TokenInfo> = {};
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 30) chunks.push(mints.slice(i, i + 30));
  const results = await Promise.all(
    chunks.map((chunk) =>
      cg<{
        data: {
          attributes: {
            address: string;
            name: string;
            symbol: string;
            decimals: number;
            image_url: string | null;
            price_usd: string | null;
            total_reserve_in_usd: string | null;
            volume_usd: { h24: string | null } | null;
          };
        }[];
      }>(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`, 60),
    ),
  );
  for (const r of results) {
    for (const { attributes: a } of r.data) {
      if (!a.price_usd) continue;
      out[a.address] = {
        name: a.name,
        symbol: a.symbol,
        image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
        decimals: a.decimals,
        usd: Number(a.price_usd),
        reserveUsd: Number(a.total_reserve_in_usd ?? 0),
        volume24hUsd: Number(a.volume_usd?.h24 ?? 0),
      };
    }
  }
  return out;
}

/** Naira per USDC over the last `days`, for the seller's chart. */
export async function getNgnHistory(days = 30): Promise<[number, number][]> {
  const data = await cg<{ prices: [number, number][] }>(
    `/coins/usd-coin/market_chart?vs_currency=ngn&days=${days}`,
    600,
  );
  return data.prices;
}
