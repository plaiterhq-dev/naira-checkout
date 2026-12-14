import "server-only";
import { fetchTx, getCheckout, getDeposit, parseMemo, received, type Checkout, type Deposit, type ReceiptMemo } from "./gateway";
import { one } from "./db";
import { demoEmail, getMerchant } from "./session";

export type Receipt = {
  checkout: Checkout;
  deposit: Deposit;
  merchantName: string | null;
  handle: string | null;
  /** The shared demo store, which has no bank by design: its naira stays in Busha. */
  demo: boolean;
  payout: { status: string; amount_ngn: number } | null;
  /** The Solana transfer into the deposit address, read back from the chain. */
  chain: { blockTime: number | null; payer: string; received: number; memo: ReceiptMemo | null } | null;
};

function memoOf(tx: NonNullable<Awaited<ReturnType<typeof fetchTx>>>) {
  for (const line of tx.meta?.logMessages ?? []) {
    const m = parseMemo(line);
    if (m) return m;
  }
  return null;
}

/** A paid checkout's receipt: our record, the deposit, the payout, and the Solana transfer re-checked onchain. */
export async function readReceipt(checkoutId: string): Promise<Receipt | null> {
  const c = await getCheckout(checkoutId);
  if (!c || !c.paidAt || !c.depositId) return null;
  const [d, m, p] = await Promise.all([
    getDeposit(c.depositId),
    getMerchant(c.merchant),
    one<{ status: string; amount_ngn: string }>("select status, amount_ngn from payouts where checkout_id = $1", [c.id]),
  ]);
  if (!d) return null;
  let chain: Receipt["chain"] = null;
  if (c.signature) {
    const tx = await fetchTx(c.signature).catch(() => null);
    if (tx && !tx.meta?.err) {
      chain = {
        blockTime: tx.blockTime ?? null,
        payer: tx.transaction.message.accountKeys[0].pubkey.toBase58(),
        received: Math.round(received(tx, d.address, d.asset) * 1e9) / 1e9,
        memo: memoOf(tx),
      };
    }
  }
  return {
    checkout: c,
    deposit: d,
    merchantName: m?.name ?? null,
    handle: m?.handle ?? null,
    demo: !!m && !m.busha_recipient_id && !!demoEmail() && m.email === demoEmail(),
    payout: p ? { status: p.status, amount_ngn: Number(p.amount_ngn) } : null,
    chain,
  };
}

/** Where the merchant's naira is, in a few words. */
export function payoutLabel(r: Receipt) {
  const s = r.payout?.status;
  if (s === "awaiting_bank") return r.demo ? "Held, demo store" : "Awaiting bank";
  return s === "delivered" ? "In their bank" : s === "failed" ? "Payout failed" : "On its way";
}
