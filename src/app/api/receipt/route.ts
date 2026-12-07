import { decodeLink } from "@/lib/link";
import { readReceipt } from "@/lib/receipt";

/** Status of a payment for a link: pending, failed, or confirmed with what the chain shows. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sig = url.searchParams.get("sig") ?? "";
  const terms = decodeLink(url.searchParams.get("link") ?? "");
  if (!terms) return Response.json({ error: "This payment link isn't valid." }, { status: 400 });
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig)) return Response.json({ error: "Bad signature." }, { status: 400 });
  try {
    return Response.json(await readReceipt(sig, terms.seller));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
