import { payableAmount } from "@/lib/currencies";
import { PublicKey } from "@solana/web3.js";
import { buildWalletTx, getCheckout, getDeposit } from "@/lib/gateway";

/** Pay from a browser wallet: a transfer of exactly the deposit amount to the deposit address. */
export async function POST(req: Request, ctx: RouteContext<"/api/checkouts/[id]/pay">) {
  const c = await getCheckout((await ctx.params).id);
  if (!c) return Response.json({ error: "This payment link doesn't exist." }, { status: 404 });
  if (c.status !== "open") return Response.json({ error: "This payment is already complete." }, { status: 409 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const d = typeof b.deposit === "string" ? await getDeposit(b.deposit) : null;
  if (!d || d.checkoutId !== c.id) return Response.json({ error: "Pick a coin first." }, { status: 400 });
  if (d.status !== "pending" || new Date(d.expiresAt).getTime() < Date.now()) {
    return Response.json({ error: "This address expired. Get a new one." }, { status: 409 });
  }
  try {
    new PublicKey(String(b.payer));
  } catch {
    return Response.json({ error: "Connect a Solana wallet first." }, { status: 400 });
  }
  try {
    const { tx, lastValidBlockHeight } = await buildWalletTx(d, String(b.payer));
    return Response.json({ tx: Buffer.from(tx.serialize()).toString("base64"), lastValidBlockHeight, amount: payableAmount(d.amount, d.asset) });
  } catch {
    return Response.json({ error: "Couldn't reach Solana to build the payment. Try again, or scan the QR code instead." }, { status: 502 });
  }
}
