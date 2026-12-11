import { BushaError } from "@/lib/busha";
import { isAsset } from "@/lib/currencies";
import { CheckoutError, getCheckout, publicDeposit, startDeposit } from "@/lib/gateway";
import { getMerchant } from "@/lib/session";

/** The buyer picked a coin: get a temporary deposit address for it from Busha, checked against Coingecko. */
export async function POST(req: Request, ctx: RouteContext<"/api/checkouts/[id]/deposit">) {
  const c = await getCheckout((await ctx.params).id);
  if (!c) return Response.json({ error: "This payment link doesn't exist." }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isAsset(b.asset)) return Response.json({ error: "Pick USDC, USDT or SOL." }, { status: 400 });
  try {
    const d = await startDeposit(c, b.asset);
    const m = await getMerchant(c.merchant);
    return Response.json({ deposit: publicDeposit(d, c, m?.name || m?.handle || "Checkout") });
  } catch (e) {
    if (e instanceof CheckoutError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof BushaError) return Response.json({ error: `The payment service couldn't make an address: ${e.message}` }, { status: 502 });
    throw e;
  }
}
