import { BushaError } from "@/lib/busha";
import { isAsset } from "@/lib/currencies";
import { CheckoutError, getCheckout, publicDeposit, startDeposit } from "@/lib/gateway";
import { getMerchant, isDemoCheckout } from "@/lib/session";

/** The buyer picked a coin: get a temporary deposit address for it from Busha, checked against Coingecko. */
export async function POST(req: Request, ctx: RouteContext<"/api/checkouts/[id]/deposit">) {
  const c = await getCheckout((await ctx.params).id);
  if (!c) return Response.json({ error: "This payment link doesn't exist." }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isAsset(b.asset)) return Response.json({ error: "Pick USDC, USDT or SOL." }, { status: 400 });
  const m = await getMerchant(c.merchant);
  // Links made in the shared demo account are for looking around: they never get a real address, so nobody can be
  // talked into paying one. The demo store's own products still check out for real.
  if (isDemoCheckout(c, m?.email)) return Response.json({ error: "This is a demo link, so it can't take payments. The demo store shows a real checkout." }, { status: 403 });
  try {
    const d = await startDeposit(c, b.asset);
    return Response.json({ deposit: publicDeposit(d, c, m?.name || m?.handle || "Checkout") });
  } catch (e) {
    if (e instanceof CheckoutError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof BushaError) return Response.json({ error: `The payment service couldn't make an address: ${e.message}` }, { status: 502 });
    throw e;
  }
}
