import { PublicKey } from "@solana/web3.js";
import { payOptions, RULES, verifyQuote, type Quote } from "@/lib/checkout";

/** The buyer's tokens that can pay the held quote, priced in naira with Coingecko data. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { link?: string; quote?: Quote; owner?: string };
  try {
    new PublicKey(body.owner ?? "");
  } catch {
    return Response.json({ error: "That isn't a Solana wallet address." }, { status: 400 });
  }
  if (!body.quote) return Response.json({ error: "Missing quote." }, { status: 400 });
  const terms = verifyQuote(body.link ?? "", body.quote);
  if (typeof terms === "string") return Response.json({ error: terms }, { status: 400 });
  try {
    return Response.json({ ...(await payOptions(body.owner!, body.quote)), rules: RULES });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
