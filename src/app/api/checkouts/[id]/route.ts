import { getAssetImages } from "@/lib/coingecko";
import { getCheckout, marketQuote, publicCheckout, publicDeposit, refreshCheckout } from "@/lib/gateway";
import { getMerchant } from "@/lib/session";

/**
 * What the buyer's page needs, polled every few seconds: the checkout, the current deposit address and
 * its status (checked with the partner and on Solana), and Coingecko's live prices for the coin picker.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/checkouts/[id]">) {
  const c0 = await getCheckout((await ctx.params).id);
  if (!c0) return Response.json({ error: "This payment link doesn't exist." }, { status: 404 });
  // The partner, Solana and Coingecko are all asked at the same time.
  const [{ checkout: c, deposit }, m, images, openMarket] = await Promise.all([
    refreshCheckout(c0).catch(() => ({ checkout: c0, deposit: null })),
    getMerchant(c0.merchant),
    getAssetImages(),
    c0.status === "open" ? marketQuote(c0).catch(() => null) : Promise.resolve(null),
  ]);
  const market = c.status === "open" ? openMarket : null;
  const name = m?.name || m?.handle || "Checkout";
  return Response.json({
    checkout: publicCheckout(c),
    deposit: publicDeposit(deposit, c, name),
    market,
    images,
    merchant: { id: c.merchant, name: m?.name ?? null, handle: m?.handle ?? null },
  });
}
