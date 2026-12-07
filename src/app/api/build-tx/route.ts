import { PublicKey } from "@solana/web3.js";
import { linkId, verifyQuote, type Quote } from "@/lib/checkout";
import { buildPayment, receiptMemo } from "@/lib/payment";

/** Builds the unsigned payment transaction for the buyer's wallet to sign. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    link?: string;
    quote?: Quote;
    payer?: string;
    inputMint?: string;
  };
  const link = body.link ?? "";
  if (!body.quote) return Response.json({ error: "Missing quote." }, { status: 400 });
  const terms = verifyQuote(link, body.quote);
  if (typeof terms === "string") return Response.json({ error: terms }, { status: 400 });
  try {
    new PublicKey(body.payer ?? "");
    new PublicKey(body.inputMint ?? "");
  } catch {
    return Response.json({ error: "Bad wallet or token address." }, { status: 400 });
  }
  if (body.payer === terms.seller) return Response.json({ error: "You can't pay your own link." }, { status: 400 });

  try {
    const memo = receiptMemo(linkId(link), terms, body.quote, body.inputMint!);
    const built = await buildPayment({ payer: body.payer!, terms, quote: body.quote, inputMint: body.inputMint!, memo });
    return Response.json({ ...built, memo });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
