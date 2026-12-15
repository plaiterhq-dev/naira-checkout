/** GET lists the signed-in merchant's products; POST adds one (not in the demo account). */
import { createProduct, listProducts, readProductInput } from "@/lib/products";
import { currentMerchant } from "@/lib/session";

export async function GET() {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  return Response.json({ products: await listProducts(me.id) });
}

export async function POST(req: Request) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "Products can't be added in the demo account." }, { status: 403 });
  const input = readProductInput(await req.json().catch(() => ({})), me.currency);
  if ("error" in input) return Response.json({ error: input.error }, { status: 400 });
  return Response.json({ product: await createProduct(me.id, input) }, { status: 201 });
}
