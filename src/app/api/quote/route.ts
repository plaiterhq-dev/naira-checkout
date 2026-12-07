import { quoteForLink } from "@/lib/checkout";

/** A fresh 10-minute quote for a payment link, at the current Coingecko rate. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("link") ?? "";
  try {
    const r = await quoteForLink(token);
    if (!r) return Response.json({ error: "This payment link isn't valid." }, { status: 400 });
    return Response.json(r.quote);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
