import { getAssetImages } from "@/lib/coingecko";
import { getCheckout, marketQuote, publicCheckout, publicDeposit, refreshCheckout } from "@/lib/gateway";
import { getMerchant } from "@/lib/session";

/**
 * What the buyer's page needs, polled every few seconds: the checkout, the current deposit address and
 * its status (checked with Busha and on Solana), and Coingecko's live prices for the coin picker.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/checkouts/[id]">) {
  const c0 = await getCheckout((await ctx.params).id);
  if (!c0) return Response.json({ error: "This payment link doesn't exist." }, { status: 404 });
  const { checkout: c, deposit } = await refreshCheckout(c0).catch(() => ({ checkout: c0, deposit: null }));
  const [m, images, market] = await Promise.all([
    getMerchant(c.merchant),
    getAssetImages(),
    c.status === "open" ? marketQuote(c).catch(() => null) : Promise.resolve(null),
  ]);
  const name = m?.name || m?.handle || "Checkout";
  return Response.json({
    checkout: publicCheckout(c),
    deposit: publicDeposit(deposit, c, name),
    market,
    images,
    merchant: { id: c.merchant, name: m?.name ?? null, handle: m?.handle ?? null },
  });
}
