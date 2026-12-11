import { getAssetPrices } from "@/lib/coingecko";
import { isCurrency } from "@/lib/currencies";

/** Live Coingecko prices of USDC, USDT and SOL in a currency: /api/rate?currency=NGN (the default). */
export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams.get("currency") ?? "NGN";
  if (!isCurrency(asked)) return Response.json({ error: "currency must be one of NGN, USD, GBP, EUR, ZAR." }, { status: 400 });
  try {
    return Response.json({ currency: asked, prices: await getAssetPrices(asked) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
