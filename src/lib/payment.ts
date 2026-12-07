import "server-only";
import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import type { Quote } from "./checkout";
import { getJupiterExactOut, getJupiterSwapInstructions, type JupiterIx } from "./jupiter";
import type { LinkTerms } from "./link";
import { connection, USDC_MINT } from "./solana";

export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
export const MEMO_PREFIX = "naira-checkout:v1 ";

/** The rate receipt that goes onchain with every payment. Short keys keep the transaction small. */
export type ReceiptMemo = {
  l: string; // link id (hash of the payment link, not the item text)
  ngn: number; // price in naira
  usdc: number; // USDC the seller receives
  r: number; // Coingecko naira per USDC used
  t: number; // when Coingecko last updated that rate (unix seconds)
  m: number; // seller markup %
  in: string; // token the buyer paid with
};

export function receiptMemo(linkId: string, terms: LinkTerms, q: Quote, inputMint: string): ReceiptMemo {
  return {
    l: linkId,
    ngn: terms.priceNgn,
    usdc: q.totalUsdc,
    r: q.ngnPerUsdc,
    t: q.rateUpdatedAt,
    m: q.markupPct,
    in: inputMint === USDC_MINT ? "USDC" : inputMint,
  };
}

const memoIx = (memo: ReceiptMemo, signer: PublicKey) =>
  new TransactionInstruction({
    programId: MEMO_PROGRAM,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    data: Buffer.from(MEMO_PREFIX + JSON.stringify(memo), "utf8"),
  });

/** Compute the memo needs on top of the swap (the memo program checks every byte). */
const MEMO_CU = 80_000;

/** Jupiter sizes its compute limit for the swap alone; add room for the seller account and memo. */
function withMemoBudget(ix: TransactionInstruction) {
  if (!ix.programId.equals(ComputeBudgetProgram.programId) || ix.data[0] !== 2) return ix;
  const units = ix.data.readUInt32LE(1);
  return ComputeBudgetProgram.setComputeUnitLimit({ units: Math.min(1_400_000, units + MEMO_CU + 30_000) });
}

const toIx = (ix: JupiterIx) =>
  new TransactionInstruction({
    programId: new PublicKey(ix.programId),
    keys: ix.accounts.map((a) => ({ pubkey: new PublicKey(a.pubkey), isSigner: a.isSigner, isWritable: a.isWritable })),
    data: Buffer.from(ix.data, "base64"),
  });

export type BuiltPayment = {
  tx: string; // base64, unsigned
  inAmount: number | null; // tokens the route expects to spend (null for USDC)
  maxInAmount: number | null;
  lastValidBlockHeight: number;
};

/**
 * One transaction: (swap the buyer's token into USDC, delivered straight to the seller) or
 * (send USDC directly), then the receipt memo. The seller gets exactly quote.totalUsdc.
 */
export async function buildPayment(opts: {
  payer: string;
  terms: LinkTerms;
  quote: Quote;
  inputMint: string;
  memo: ReceiptMemo;
}): Promise<BuiltPayment> {
  const payer = new PublicKey(opts.payer);
  const seller = new PublicKey(opts.terms.seller);
  const usdc = new PublicKey(USDC_MINT);
  const usdcRaw = BigInt(Math.round(opts.quote.totalUsdc * 1e6));
  const sellerAta = getAssociatedTokenAddressSync(usdc, seller, true);
  const conn = connection();

  // Buyer pays the seller's USDC account rent if the seller has never held USDC (about 0.002 SOL).
  const createSellerAta = createAssociatedTokenAccountIdempotentInstruction(payer, sellerAta, seller, usdc);

  let ixs: TransactionInstruction[];
  let luts: AddressLookupTableAccount[] = [];
  let inAmount: number | null = null;
  let maxInAmount: number | null = null;

  if (opts.inputMint === USDC_MINT) {
    const payerAta = getAssociatedTokenAddressSync(usdc, payer, true);
    ixs = [
      ComputeBudgetProgram.setComputeUnitLimit({ units: 30_000 + MEMO_CU }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }),
      createSellerAta,
      createTransferCheckedInstruction(payerAta, usdc, sellerAta, payer, usdcRaw, 6),
    ];
  } else {
    const quote = await getJupiterExactOut(opts.inputMint, Number(usdcRaw));
    if (!quote) throw new Error("No swap route pays an exact USDC amount from this token.");
    const swap = await getJupiterSwapInstructions(quote, opts.payer, sellerAta.toBase58());
    const decimals = await tokenDecimals(opts.inputMint);
    inAmount = Number(quote.inAmount) / 10 ** decimals;
    maxInAmount = Number(quote.otherAmountThreshold) / 10 ** decimals;
    ixs = [
      ...swap.computeBudgetInstructions.map(toIx).map(withMemoBudget),
      createSellerAta,
      ...swap.setupInstructions.map(toIx),
      toIx(swap.swapInstruction),
      ...(swap.cleanupInstruction ? [toIx(swap.cleanupInstruction)] : []),
    ];
    luts = (
      await Promise.all(swap.addressLookupTableAddresses.map((a) => conn.getAddressLookupTable(new PublicKey(a))))
    )
      .map((r) => r.value)
      .filter((v): v is AddressLookupTableAccount => v !== null);
  }

  ixs.push(memoIx(opts.memo, payer));

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  const msg = new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message(
    luts,
  );
  const tx = new VersionedTransaction(msg);
  const bytes = tx.serialize();
  if (bytes.length > 1232) throw new Error("This swap route is too large for one transaction. Try another token.");
  return { tx: Buffer.from(bytes).toString("base64"), inAmount, maxInAmount, lastValidBlockHeight };
}

async function tokenDecimals(mint: string) {
  const info = await connection().getParsedAccountInfo(new PublicKey(mint));
  const data = info.value?.data;
  if (data && "parsed" in data) return (data.parsed.info.decimals as number) ?? 0;
  throw new Error("Couldn't read that token.");
}
