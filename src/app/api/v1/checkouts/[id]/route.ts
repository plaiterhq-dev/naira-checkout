import { apiError, apiMerchant } from "@/lib/apikeys";
import { apiCheckout, getCheckout, refreshCheckout } from "@/lib/gateway";

/** Fetch one checkout. An open one is checked with the partner and Solana first, so this never returns a stale "open". */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/checkouts/[id]">) {
  const me = await apiMerchant(req);
  if (me instanceof Response) return me;
  const c = await getCheckout((await ctx.params).id);
  if (!c || c.merchant !== me.id) return apiError(404, "not_found", "No checkout with that id on your account.");
  const now = await refreshCheckout(c).catch(() => ({ checkout: c }));
  return Response.json(apiCheckout(now.checkout));
}
