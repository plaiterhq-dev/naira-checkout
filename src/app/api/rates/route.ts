import { getUsdcRates } from "@/lib/coingecko";

/** USDC priced in each supported currency (Coingecko), so pages can show a price in the buyer's own currency. */
export async function GET() {
  try {
    return Response.json(await getUsdcRates(), { headers: { "cache-control": "public, max-age=60, s-maxage=300" } });
  } catch {
    return Response.json({ error: "Rates are unavailable right now." }, { status: 503 });
  }
}
