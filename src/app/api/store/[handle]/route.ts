import { createCheckout } from "@/lib/gateway";
import { one } from "@/lib/db";
import { getProduct } from "@/lib/products";
import { toMerchant } from "@/lib/session";

/** A buyer taps "Buy" on a storefront: make a checkout for that product and send them to it. */
export async function POST(req: Request, ctx: RouteContext<"/api/store/[handle]">) {
  const { handle } = await ctx.params;
  const row = await one("select * from merchants where handle = $1", [handle.toLowerCase()]);
  if (!row) return Response.json({ error: "This store doesn't exist." }, { status: 404 });
  const m = toMerchant(row);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const p = typeof b.product_id === "string" ? await getProduct(b.product_id) : null;
  if (!p || !p.active || p.merchant !== m.id) return Response.json({ error: "This product isn't for sale any more." }, { status: 404 });
  const c = await createCheckout({
    merchant: m.id,
    productId: p.id,
    title: p.title,
    amount: p.price,
    currency: p.currency,
    markupPct: m.markup_pct,
    source: "store",
  });
  return Response.json({ url: `/c/${c.id}` }, { status: 201 });
}
