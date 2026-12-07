import { PublicKey } from "@solana/web3.js";
import { getNgnHistory, getNgnRate } from "@/lib/coingecko";
import { sellerPayments } from "@/lib/receipt";

/** A seller's checkout payments from the chain, valued in naira then and now, plus the naira rate history. */
export async function GET(req: Request) {
  const seller = new URL(req.url).searchParams.get("seller") ?? "";
  try {
    new PublicKey(seller);
  } catch {
    return Response.json({ error: "That isn't a Solana wallet address." }, { status: 400 });
  }
  try {
    const [payments, rate, history] = await Promise.all([sellerPayments(seller), getNgnRate(), getNgnHistory(90)]);
    return Response.json({ payments, rate, history });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
