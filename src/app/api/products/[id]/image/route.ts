import { productPhoto } from "@/lib/products";

/**
 * A product's uploaded photo. Public, like the store page it appears on.
 * Only the address with the current ?v= is cached for good; any other gets the photo uncached.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/products/[id]/image">) {
  const photo = await productPhoto((await ctx.params).id);
  if (!photo) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  const current = new URL(req.url).searchParams.get("v") === photo.version;
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      "content-type": photo.type,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "cache-control": current ? "public, max-age=31536000, s-maxage=31536000, immutable" : "no-store",
    },
  });
}
