/** PATCH edits and DELETE archives one of the signed-in merchant's products. Neither is allowed in the demo account. */
import { archiveProduct, readProductInput, updateProduct } from "@/lib/products";
import { currentMerchant } from "@/lib/session";

export async function PATCH(req: Request, ctx: RouteContext<"/api/products/[id]">) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "Products can't be changed in the demo account." }, { status: 403 });
  const input = readProductInput(await req.json().catch(() => ({})), me.currency);
  if ("error" in input) return Response.json({ error: input.error }, { status: 400 });
  const product = await updateProduct((await ctx.params).id, me.id, input);
  if (!product) return Response.json({ error: "Product not found." }, { status: 404 });
  return Response.json({ product });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/products/[id]">) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "Products can't be removed in the demo account." }, { status: 403 });
  const ok = await archiveProduct((await ctx.params).id, me.id);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Product not found." }, { status: 404 });
}
