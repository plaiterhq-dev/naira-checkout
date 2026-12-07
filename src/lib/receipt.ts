import "server-only";
import { PublicKey, type ParsedTransactionWithMeta, type TokenBalance } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { MEMO_PREFIX, type ReceiptMemo } from "./payment";
import { connection, USDC_MINT } from "./solana";

export type Payment = {
  signature: string;
  blockTime: number | null;
  payer: string;
  seller: string;
  memo: ReceiptMemo | null;
  sellerReceivedUsdc: number; // read from the chain's balances, not from the memo
};

export type ChainReceipt =
  | { status: "pending" }
  | { status: "failed"; error: string }
  | ({ status: "confirmed" } & Payment);

function readMemo(tx: ParsedTransactionWithMeta): ReceiptMemo | null {
  for (const ix of tx.transaction.message.instructions) {
    if ("parsed" in ix && ix.program === "spl-memo" && typeof ix.parsed === "string" && ix.parsed.startsWith(MEMO_PREFIX)) {
      try {
        return JSON.parse(ix.parsed.slice(MEMO_PREFIX.length)) as ReceiptMemo;
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** USDC balance change per owner in one transaction. */
function usdcDeltas(tx: ParsedTransactionWithMeta) {
  const d = new Map<string, number>();
  const add = (list: TokenBalance[] | null | undefined, sign: number) => {
    for (const b of list ?? []) {
      if (b.mint !== USDC_MINT || !b.owner) continue;
      d.set(b.owner, (d.get(b.owner) ?? 0) + sign * Number(b.uiTokenAmount.uiAmount ?? 0));
    }
  };
  add(tx.meta?.postTokenBalances, 1);
  add(tx.meta?.preTokenBalances, -1);
  return d;
}

/** A checkout payment from a parsed transaction. Without `seller`, the seller is whoever gained the most USDC. */
export function toPayment(tx: ParsedTransactionWithMeta, signature: string, seller?: string): Payment {
  const payer = tx.transaction.message.accountKeys[0].pubkey.toBase58();
  const deltas = usdcDeltas(tx);
  const to =
    seller ??
    [...deltas.entries()].filter(([o]) => o !== payer).sort((a, b) => b[1] - a[1])[0]?.[0] ??
    "";
  return {
    signature,
    blockTime: tx.blockTime ?? null,
    payer,
    seller: to,
    memo: readMemo(tx),
    sellerReceivedUsdc: Math.round((deltas.get(to) ?? 0) * 1e6) / 1e6,
  };
}

async function getTx(signature: string) {
  return connection().getParsedTransaction(signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
}

/** Reads a payment back from Solana: did it land, what does the memo say, what did the seller actually get. */
export async function readReceipt(signature: string, seller?: string): Promise<ChainReceipt> {
  const tx = await getTx(signature);
  if (!tx) {
    const st = await connection().getSignatureStatus(signature, { searchTransactionHistory: false });
    if (st.value?.err) return { status: "failed", error: JSON.stringify(st.value.err) };
    return { status: "pending" };
  }
  if (tx.meta?.err) return { status: "failed", error: JSON.stringify(tx.meta.err) };
  return { status: "confirmed", ...toPayment(tx, signature, seller) };
}

/**
 * Every checkout payment a seller has received, newest first, read from their USDC account's history.
 * Nothing is stored by us: the chain is the database.
 */
export async function sellerPayments(seller: string, limit = 60): Promise<Payment[]> {
  const ata = getAssociatedTokenAddressSync(new PublicKey(USDC_MINT), new PublicKey(seller), true);
  const sigs = (await connection().getSignaturesForAddress(ata, { limit })).filter((s) => !s.err);
  const out: Payment[] = [];
  // Small batches: public RPCs rate-limit, and one newer-version transaction must not sink the rest.
  for (let i = 0; i < sigs.length; i += 4) {
    const batch = await Promise.all(
      sigs.slice(i, i + 4).map(async (s) => {
        try {
          const tx = await getTx(s.signature);
          return tx ? toPayment(tx, s.signature, seller) : null;
        } catch {
          return null;
        }
      }),
    );
    for (const p of batch) if (p?.memo && p.sellerReceivedUsdc > 0) out.push(p);
  }
  return out;
}
