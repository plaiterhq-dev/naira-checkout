import "server-only";
import { after } from "next/server";
import {
  ComputeBudgetProgram,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  type ParsedTransactionWithMeta,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { createDepositAddress, getTransfer, payoutToBank } from "./partner";
import { getAssetPrices } from "./coingecko";
import { ASSET_CODES, ASSETS, PEG_BAND, isAsset, isCurrency, payableAmount, payableText, type AssetCode, type CurrencyCode } from "./currencies";
import { newId, one, q } from "./db";
import { getMerchant } from "./session";
import { connection, USDC_MINT, USDT_MINT } from "./solana";
import { notify } from "./webhooks";

/**
 * The gateway core. A checkout asks for a price in the merchant's currency. The buyer picks USDC, USDT
 * or SOL and gets a temporary Solana deposit address from the partner, with a countdown. The partner converts the
 * deposit to naira; we pay the merchant's bank. Coingecko is the referee: it converts foreign prices to
 * naira, pauses stablecoins off their peg, and refuses a partner rate that's too far from the market.
 */

/** The most the partner's rate may fall below Coingecko's market rate before we refuse it, in percent. */
// A typo in the setting must not switch the check off (NaN compares false), so anything unusable means 3.
const spreadSetting = Number(process.env.MAX_SPREAD_PCT);
export const MAX_SPREAD_PCT = Number.isFinite(spreadSetting) && spreadSetting > 0 && spreadSetting <= 50 ? spreadSetting : 3;
export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
/** Coins the partner takes on Solana but can't sell for naira (is_ramp_sell_supported false in its currency list). */
const NO_NAIRA = new Set<string>((process.env.PARTNER_NO_NAIRA ?? "").split(",").filter(Boolean));

export const MEMO_PREFIX = "checkout:v3 ";
export const MINTS: Record<Exclude<AssetCode, "SOL">, string> = { USDC: USDC_MINT, USDT: USDT_MINT };

export type CheckoutStatus = "open" | "paid" | "settled" | "expired" | "failed";

export type Checkout = {
  id: string;
  merchant: string;
  productId: string | null;
  title: string;
  amount: number; // merchant's price, before markup
  currency: CurrencyCode;
  markupPct: number;
  status: CheckoutStatus;
  amountNgn: number | null; // naira the merchant receives, fixed when a deposit is made
  asset: AssetCode | null;
  paidAmount: number | null; // coins paid
  rateNgn: number | null; // the partner's naira per coin
  marketRateNgn: number | null; // Coingecko's naira per coin at the same moment
  signature: string | null;
  payer: string | null;
  depositId: string | null;
  clientReference: string | null;
  successUrl: string | null;
  metadata: Record<string, unknown> | null;
  source: string;
  createdAt: string;
  paidAt: string | null;
  settledAt: string | null;
};

/** The partner's transfer status for the deposit, plus "rejected" when we refused the partner's rate and "expired" when the address ran out unused. */
export type DepositStatus =
  | "pending"
  | "processing"
  | "funds_received"
  | "funds_converted"
  | "completed"
  | "failed"
  | "cancelled"
  | "expired"
  | "rejected";

/** Partner statuses that mean the coins arrived and are being converted, and the ones that mean the naira is in. */
const ARRIVED = new Set(["processing", "funds_received"]);
const CONVERTED = new Set(["funds_converted", "completed"]);

export type Deposit = {
  id: string;
  checkoutId: string;
  partnerRef: string;
  asset: AssetCode;
  network: string;
  address: string;
  amount: number;
  amountNgn: number;
  rateNgn: number;
  marketRateNgn: number;
  status: DepositStatus;
  seenSignature: string | null;
  seenPayer: string | null;
  expiresAt: string;
  createdAt: string;
};

const json = <T,>(v: unknown): T | null => (v == null ? null : typeof v === "string" ? (JSON.parse(v) as T) : (v as T));
const iso = (v: unknown) => (v == null ? null : new Date(v as string).toISOString());
const num = (v: unknown) => (v == null ? null : Number(v));

export function toCheckout(r: Record<string, unknown>): Checkout {
  return {
    id: String(r.id),
    merchant: String(r.merchant),
    productId: (r.product_id as string) ?? null,
    title: String(r.title),
    amount: Number(r.amount),
    currency: (isCurrency(r.currency) ? r.currency : "NGN") as CurrencyCode,
    markupPct: Number(r.markup_pct ?? 0),
    status: r.status as CheckoutStatus,
    amountNgn: num(r.amount_ngn),
    asset: isAsset(r.asset) ? r.asset : null,
    paidAmount: num(r.paid_amount),
    rateNgn: num(r.rate_ngn),
    marketRateNgn: num(r.market_rate_ngn),
    signature: (r.signature as string) ?? null,
    payer: (r.payer as string) ?? null,
    depositId: (r.deposit_id as string) ?? null,
    clientReference: (r.client_reference as string) ?? null,
    successUrl: (r.success_url as string) ?? null,
    metadata: json<Record<string, unknown>>(r.metadata),
    source: String(r.source ?? "link"),
    createdAt: iso(r.created_at)!,
    paidAt: iso(r.paid_at),
    settledAt: iso(r.settled_at),
  };
}

export function toDeposit(r: Record<string, unknown>): Deposit {
  return {
    id: String(r.id),
    checkoutId: String(r.checkout_id),
    partnerRef: String(r.partner_ref),
    asset: r.asset as AssetCode,
    network: String(r.network),
    address: String(r.address),
    amount: Number(r.amount),
    amountNgn: Number(r.amount_ngn),
    rateNgn: Number(r.rate_ngn),
    marketRateNgn: Number(r.market_rate_ngn),
    status: r.status as DepositStatus,
    seenSignature: (r.seen_signature as string) ?? null,
    seenPayer: (r.seen_payer as string) ?? null,
    expiresAt: iso(r.expires_at)!,
    createdAt: iso(r.created_at)!,
  };
}

export async function createCheckout(o: {
  merchant: string;
  title: string;
  amount: number;
  currency: CurrencyCode;
  markupPct: number;
  productId?: string | null;
  source?: "link" | "store" | "api";
  clientReference?: string | null;
  successUrl?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  const id = newId("chk");
  await q(
    `insert into checkouts (id, merchant, product_id, title, amount, currency, markup_pct, client_reference, success_url, metadata, source)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      id,
      o.merchant,
      o.productId ?? null,
      o.title,
      o.amount,
      o.currency,
      o.markupPct,
      o.clientReference ?? null,
      o.successUrl ?? null,
      o.metadata ? JSON.stringify(o.metadata) : null,
      o.source ?? "link",
    ],
  );
  return (await getCheckout(id))!;
}

export async function getCheckout(id: string) {
  const r = await one("select * from checkouts where id = $1", [id]);
  return r ? toCheckout(r) : null;
}

export async function listCheckouts(merchant: string, limit = 100) {
  const rows = await q("select * from checkouts where merchant = $1 order by created_at desc limit $2", [merchant, limit]);
  return rows.map(toCheckout);
}

export async function latestDeposit(checkoutId: string) {
  const r = await one("select * from deposits where checkout_id = $1 and status <> 'rejected' order by created_at desc limit 1", [checkoutId]);
  return r ? toDeposit(r) : null;
}

export async function getDeposit(id: string) {
  const r = await one("select * from deposits where id = $1", [id]);
  return r ? toDeposit(r) : null;
}

const total = (c: Checkout) => c.amount * (1 + c.markupPct / 100);

export type CoinOption = {
  amount: number; // Coingecko estimate of coins to pay; the partner's exact amount comes with the address
  marketRateNgn: number; // Coingecko: naira per coin
  usd: number; // Coingecko: dollars per coin
  enabled: boolean;
  reason?: string;
};

export type MarketQuote = {
  at: number;
  rateUpdatedAt: number; // Coingecko's last update, unix seconds
  amountNgn: number; // naira the merchant receives
  ngnPerUnit: number; // naira per one unit of the checkout's currency (1 for NGN), Coingecko
  coins: Record<AssetCode, CoinOption>;
};

/**
 * Coingecko's view of a checkout right now: the naira the merchant should get (foreign prices converted
 * through USDC, which tracks the dollar) and roughly what each coin would cost. Stablecoins off their $1
 * peg are paused.
 */
export async function marketQuote(c: Checkout): Promise<MarketQuote> {
  const ngn = await getAssetPrices("NGN");
  let ngnPerUnit = 1;
  if (c.currency !== "NGN") {
    const cur = await getAssetPrices(c.currency);
    ngnPerUnit = ngn.USDC.fiat / cur.USDC.fiat;
  }
  const amountNgn = Math.round(total(c) * ngnPerUnit * 100) / 100;
  const coins = {} as Record<AssetCode, CoinOption>;
  for (const a of ASSET_CODES) {
    const p = ngn[a];
    const offPeg = ASSETS[a].stable && (p.usd < PEG_BAND.min || p.usd > PEG_BAND.max);
    const d = ASSETS[a].stable ? 2 : 6;
    coins[a] = {
      amount: Math.ceil((amountNgn / p.fiat) * 10 ** d) / 10 ** d,
      marketRateNgn: p.fiat,
      usd: p.usd,
      enabled: !offPeg && !NO_NAIRA.has(a),
      reason: NO_NAIRA.has(a)
        ? `${a} can't be converted to naira by our payment partner yet.`
        : offPeg
          ? `${a} is at $${p.usd.toFixed(3)} on Coingecko, off its $1 peg, so it's paused.`
          : undefined,
    };
  }
  const updated = Math.max(...ASSET_CODES.map((a) => ngn[a].updatedAt));
  return { at: Math.floor(Date.now() / 1000), rateUpdatedAt: updated, amountNgn, ngnPerUnit, coins };
}

export class CheckoutError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/**
 * Gives the buyer a deposit address for the coin they picked. Reuses the open one for that coin; otherwise
 * asks the partner for a new one (a quote, then a transfer), then checks the partner's rate against Coingecko before showing it.
 */
export async function startDeposit(c: Checkout, asset: AssetCode): Promise<Deposit> {
  if (c.status !== "open") throw new CheckoutError("This checkout is already paid or closed.", 409);
  const open = await one(
    "select * from deposits where checkout_id = $1 and asset = $2 and status = 'pending' and expires_at > now() + interval '60 seconds' order by created_at desc limit 1",
    [c.id, asset],
  );
  if (open) return toDeposit(open);

  const m = await marketQuote(c);
  const coin = m.coins[asset];
  if (!coin.enabled) throw new CheckoutError(coin.reason ?? `${asset} is paused.`, 409);
  const id = newId("dep", 10);
  const t = await createDepositAddress({ asset, targetNgn: m.amountNgn, reference: id });
  if (!t.address || !t.expiresAt) throw new CheckoutError("Our conversion partner didn't return a deposit address. Try again.", 502);
  const rateNgn = t.targetAmount / t.sourceAmount;
  if (!Number.isFinite(rateNgn) || rateNgn <= 0 || !(t.sourceAmount > 0)) {
    throw new CheckoutError("Our conversion partner didn't return a usable amount for this coin. Try again.", 502);
  }
  const spread = ((coin.marketRateNgn - rateNgn) / coin.marketRateNgn) * 100;
  const status: DepositStatus = spread > MAX_SPREAD_PCT ? "rejected" : "pending";
  const row = await one(
    `insert into deposits (id, checkout_id, partner_ref, asset, network, address, amount, amount_ngn, rate_ngn, market_rate_ngn, status, expires_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning *`,
    [id, c.id, t.transferId, asset, t.network, t.address, t.sourceAmount, t.targetAmount, rateNgn, coin.marketRateNgn, status, t.expiresAt],
  );
  if (status === "rejected") {
    throw new CheckoutError(
      `Our partner's ${asset} rate is ${spread.toFixed(1)}% below Coingecko's market rate (our limit is ${MAX_SPREAD_PCT}%). Try another coin or try again shortly.`,
      409,
    );
  }
  return toDeposit(row!);
}

/** Coins a transaction delivered to `owner`. */
export function received(tx: ParsedTransactionWithMeta, owner: string, asset: AssetCode) {
  const meta = tx.meta;
  if (!meta) return 0;
  if (asset === "SOL") {
    const keys = tx.transaction.message.accountKeys.map((k) => k.pubkey.toBase58());
    const i = keys.indexOf(owner);
    return i < 0 ? 0 : (meta.postBalances[i] - meta.preBalances[i]) / LAMPORTS_PER_SOL;
  }
  const mint = MINTS[asset];
  const sum = (list: typeof meta.postTokenBalances) =>
    (list ?? []).filter((b) => b.owner === owner && b.mint === mint).reduce((s, b) => s + Number(b.uiTokenAmount.uiAmountString ?? 0), 0);
  return sum(meta.postTokenBalances) - sum(meta.preTokenBalances);
}

export const fetchTx = (sig: string) => connection().getParsedTransaction(sig, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });

/** Looks at the deposit address on Solana: the first successful transfer of the coin into it since the deposit was made. */
async function seenOnSolana(d: Deposit) {
  // USDC and USDT arrive in the address's token account for that coin, which is where their transactions are listed.
  const owner = new PublicKey(d.address);
  const watch = d.asset === "SOL" ? owner : getAssociatedTokenAddressSync(new PublicKey(MINTS[d.asset]), owner, true);
  const sigs = await connection().getSignaturesForAddress(watch, { limit: 10 }, "confirmed");
  const since = new Date(d.createdAt).getTime() / 1000 - 60;
  for (const s of sigs.reverse()) {
    if (s.err || (s.blockTime && s.blockTime < since)) continue;
    const tx = await fetchTx(s.signature); // a failed fetch is an error, never "nothing found"
    if (tx && !tx.meta?.err && received(tx, d.address, d.asset) > 0) {
      return { signature: s.signature, payer: tx.transaction.message.accountKeys[0].pubkey.toBase58() };
    }
  }
  return null;
}

/** Marks a checkout paid once, sends the merchant's webhook, and starts the payout to their bank. */
async function markPaid(c: Checkout, d: Deposit, signature: string | null, payer: string | null) {
  const row = await one(
    `update checkouts set status = 'paid', asset = $2, paid_amount = $3, rate_ngn = $4, market_rate_ngn = $5, amount_ngn = $6,
       signature = $7, payer = $8, deposit_id = $9, paid_at = now()
     where id = $1 and status = 'open' returning *`,
    [c.id, d.asset, d.amount, d.rateNgn, d.marketRateNgn, d.amountNgn, signature, payer, d.id],
  );
  if (!row) return (await getCheckout(c.id)) ?? c;
  const paid = toCheckout(row);
  notify(paid, "checkout.paid", { object: apiCheckout(paid) });
  await startPayout(paid).catch((e) => console.error("payout", paid.id, e));
  return paid;
}

/**
 * Brings a checkout up to date: asks the partner about its open deposits and watches their addresses on Solana.
 * The checkout is paid once the partner has converted the coins to naira; seeing them arrive onchain, or the partner
 * reporting funds received, shows the buyer progress sooner.
 */
/** The promise's result, or null if it fails or takes longer than ms. */
function withinMs<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

const solanaChecked = new Map<string, number>();
/** True at most once every 15 seconds per deposit (per server instance), to spare the public Solana server. */
function solanaDue(depositId: string) {
  const now = Date.now();
  if (now - (solanaChecked.get(depositId) ?? 0) < 15_000) return false;
  solanaChecked.set(depositId, now);
  if (solanaChecked.size > 5000) solanaChecked.clear();
  return true;
}

export async function refreshCheckout(c: Checkout): Promise<{ checkout: Checkout; deposit: Deposit | null }> {
  if (c.status !== "open") return { checkout: c, deposit: c.depositId ? await getDeposit(c.depositId) : await latestDeposit(c.id) };
  const rows = await q(
    `select * from deposits where checkout_id = $1 and status not in ('cancelled', 'rejected', 'failed')
       and (status <> 'expired' or expires_at > now() - interval '24 hours') order by created_at desc`,
    [c.id],
  );
  let current = c;
  for (const d of rows.map(toDeposit)) {
    // The partner and Solana are asked at the same time. Solana is only a hint for the buyer ("we see your payment")
    // and the receipt's proof, so it's asked at most every 15 seconds per address, and the response waits for it
    // at most 1.5 seconds: a slower answer is saved after the response, for the next poll.
    let seen = d.seenSignature ? { signature: d.seenSignature, payer: d.seenPayer } : null;
    const askSolana = !seen && (d.status === "pending" || d.status === "expired" || ARRIVED.has(d.status)) && solanaDue(d.id);
    // A Solana error rejects, and withinMs turns it into null: "didn't answer", never "nothing found".
    const solana = askSolana ? seenOnSolana(d).then((r) => ({ r })) : null;
    const [t, quick] = await Promise.all([
      getTransfer(d.partnerRef).catch(() => null),
      solana ? withinMs(solana, 1500) : Promise.resolve(null),
    ]);
    // Did Solana answer in time? (quick is null on a timeout, { r: null } when it answered "nothing yet".)
    const solanaAnswered = quick !== null;
    seen ??= quick?.r ?? null;
    if (solana && !solanaAnswered) {
      after(async () => {
        const answer = await withinMs(solana, 6000);
        if (!answer) return; // still no answer: the next due poll asks again
        if (answer.r) {
          await q(
            "update deposits set seen_signature = coalesce(seen_signature, $2), seen_payer = coalesce(seen_payer, $3), updated_at = now() where id = $1",
            [d.id, answer.r.signature, answer.r.payer],
          );
          // If the checkout was already marked paid without it, the receipt gets its onchain proof now.
          await q(
            "update checkouts set signature = coalesce(signature, $2), payer = coalesce(payer, $3) where deposit_id = $1",
            [d.id, answer.r.signature, answer.r.payer],
          );
        } else if (new Date(d.expiresAt).getTime() < Date.now()) {
          // Solana answered "nothing sent" for an address that has run out.
          await q("update deposits set status = 'expired', updated_at = now() where id = $1 and status = 'pending' and seen_signature is null", [d.id]);
        }
      });
    }
    let status = (t?.status as DepositStatus | undefined) ?? d.status;
    // An address that ran out with nothing sent to it is finished, whatever the partner still says.
    // Only on a poll that actually looked on Solana, so a skipped check never hides coins that did arrive.
    if (status === "pending" && !seen && solanaAnswered && new Date(d.expiresAt).getTime() < Date.now()) status = "expired";
    await q(
      "update deposits set status = $2, seen_signature = coalesce($3, seen_signature), seen_payer = coalesce($4, seen_payer), updated_at = now() where id = $1",
      [d.id, status, seen?.signature ?? null, seen?.payer ?? null],
    );
    if (CONVERTED.has(status)) {
      // Record the onchain transaction for the receipt, even if the throttle skipped Solana on this poll.
      seen ??= solana ? ((await withinMs(solana, 6000))?.r ?? null) : await withinMs(seenOnSolana(d), 6000);
      current = await markPaid(current, { ...d, status }, seen?.signature ?? null, seen?.payer ?? null);
      break;
    }
  }
  return { checkout: current, deposit: current.depositId ? await getDeposit(current.depositId) : await latestDeposit(c.id) };
}

/**
 * Sends the merchant's naira to their bank through the partner, at most once per checkout. Waits as "awaiting_bank"
 * if they haven't added a bank account yet. A payout row is claimed atomically (insert, or awaiting_bank ->
 * processing) before the partner is called, so concurrent callers can't pay twice.
 */
export async function startPayout(c: Checkout) {
  if ((c.status !== "paid" && c.status !== "settled") || !c.amountNgn) return;
  const m = await getMerchant(c.merchant);
  if (!m?.partner_recipient_id) {
    await q(
      "insert into payouts (id, merchant, checkout_id, amount_ngn, status) values ($1,$2,$3,$4,'awaiting_bank') on conflict (checkout_id) do nothing",
      [newId("pay", 10), c.merchant, c.id, c.amountNgn],
    );
    return;
  }
  const claimed =
    (await one<{ id: string }>(
      "insert into payouts (id, merchant, checkout_id, amount_ngn, status) values ($1,$2,$3,$4,'processing') on conflict (checkout_id) do nothing returning id",
      [newId("pay", 10), c.merchant, c.id, c.amountNgn],
    )) ??
    (await one<{ id: string }>(
      "update payouts set status = 'processing', updated_at = now() where checkout_id = $1 and status = 'awaiting_bank' returning id",
      [c.id],
    ));
  if (!claimed) return;
  try {
    // The payout id is the partner's reference, so a retry with the same id can be matched to an earlier attempt.
    const t = await payoutToBank({ recipientId: m.partner_recipient_id, amountNgn: c.amountNgn, reference: claimed.id });
    await q("update payouts set partner_transfer_id = $2, detail = $3, updated_at = now() where id = $1", [claimed.id, t.id, JSON.stringify(t)]);
  } catch (e) {
    // A refusal from the partner means nothing was sent. A timeout or network error might have been sent: mark it for checking by hand.
    const refused = e instanceof Error && e.name === "PartnerError" && (e as Error & { status: number }).status < 500;
    // Only if the partner's webhook hasn't already matched this payout to its transfer in the meantime.
    await q("update payouts set status = $2, detail = $3, updated_at = now() where id = $1 and partner_transfer_id is null", [
      claimed.id,
      refused ? "failed" : "check",
      JSON.stringify({ error: (e as Error).message }),
    ]);
  }
}

/** The partner says a payout transfer failed or was cancelled. */
export async function markPayoutFailed(transferId: string, status: string) {
  await q("update payouts set status = 'failed', detail = $2, updated_at = now() where partner_transfer_id = $1 and status <> 'delivered'", [
    transferId,
    JSON.stringify({ partner_status: status }),
  ]);
}

export async function markSettled(transferId: string) {
  const p = await one<{ checkout_id: string }>(
    "update payouts set status = 'delivered', updated_at = now() where partner_transfer_id = $1 and status <> 'delivered' returning checkout_id",
    [transferId],
  );
  if (!p) return;
  const row = await one("update checkouts set status = 'settled', settled_at = now() where id = $1 and status = 'paid' returning *", [p.checkout_id]);
  if (row) {
    const c = toCheckout(row);
    notify(c, "checkout.settled", { object: apiCheckout(c) });
  }
}

/** The receipt memo written onchain with wallet and QR payments. */
export type ReceiptMemo = { c: string; a: AssetCode; amt: number; ngn: number; r: number; mk: number };
export const memoText = (m: ReceiptMemo) => MEMO_PREFIX + JSON.stringify(m);
export function parseMemo(text: string): ReceiptMemo | null {
  const i = text.indexOf(MEMO_PREFIX);
  if (i < 0) return null;
  try {
    const m = JSON.parse(text.slice(i + MEMO_PREFIX.length).replace(/"\s*$/, "")) as ReceiptMemo;
    return typeof m.c === "string" && isAsset(m.a) ? m : null;
  } catch {
    return null;
  }
}
export const depositMemo = (d: Deposit): ReceiptMemo => ({
  c: d.checkoutId,
  a: d.asset,
  amt: d.amount,
  ngn: d.amountNgn,
  r: Math.round(d.rateNgn * 100) / 100,
  mk: Math.round(d.marketRateNgn * 100) / 100,
});

/** Optional: pay from a browser wallet instead of scanning. A plain transfer to the deposit address plus the memo. */
export async function buildWalletTx(d: Deposit, payerAddress: string) {
  const payer = new PublicKey(payerAddress);
  const to = new PublicKey(d.address);
  const ixs: TransactionInstruction[] = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 120_000 }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 50_000 }),
  ];
  if (d.asset === "SOL") {
    ixs.push(SystemProgram.transfer({ fromPubkey: payer, toPubkey: to, lamports: Math.round(payableAmount(d.amount, "SOL") * LAMPORTS_PER_SOL) }));
  } else {
    const mint = new PublicKey(MINTS[d.asset]);
    const decimals = ASSETS[d.asset].decimals;
    const fromAta = getAssociatedTokenAddressSync(mint, payer, true);
    const toAta = getAssociatedTokenAddressSync(mint, to, true);
    ixs.push(createAssociatedTokenAccountIdempotentInstruction(payer, toAta, to, mint));
    ixs.push(createTransferCheckedInstruction(fromAta, mint, toAta, payer, BigInt(Math.round(payableAmount(d.amount, d.asset) * 10 ** decimals)), decimals));
  }
  ixs.push(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: Buffer.from(memoText(depositMemo(d))) }));
  const { blockhash, lastValidBlockHeight } = await connection().getLatestBlockhash("confirmed");
  const msg = new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message();
  return { tx: new VersionedTransaction(msg), lastValidBlockHeight };
}

/** A Solana Pay transfer request for the QR code: phone wallets fill in the address, coin, amount and memo. */
export function solanaPayUrl(d: Deposit, label: string, message: string) {
  const u = new URLSearchParams({ amount: payableText(d.amount, d.asset) });
  if (d.asset !== "SOL") u.set("spl-token", MINTS[d.asset]);
  u.set("label", label);
  u.set("message", message);
  u.set("memo", memoText(depositMemo(d)));
  return `solana:${d.address}?${u.toString()}`;
}

/** What the buyer's page needs about the current deposit. */
export function publicDeposit(d: Deposit | null, c: Checkout, merchantName: string) {
  if (!d || d.status === "rejected") return null;
  return {
    id: d.id,
    asset: d.asset,
    network: d.network,
    address: d.address,
    amount: payableAmount(d.amount, d.asset),
    amount_ngn: d.amountNgn,
    rate_ngn: d.rateNgn,
    market_rate_ngn: d.marketRateNgn,
    status: d.status,
    seen_signature: d.seenSignature,
    expires_at: d.expiresAt,
    pay_url: solanaPayUrl(d, merchantName, c.title),
  };
}

/** Public view of a checkout, safe to send to a buyer's browser. */
export function publicCheckout(c: Checkout) {
  return {
    id: c.id,
    title: c.title,
    amount: c.amount,
    currency: c.currency,
    markup_pct: c.markupPct,
    total: Math.round(total(c) * 100) / 100,
    status: c.status,
    amount_ngn: c.amountNgn,
    asset: c.asset,
    paid_amount: c.paidAmount,
    rate_ngn: c.rateNgn,
    market_rate_ngn: c.marketRateNgn,
    signature: c.signature,
    payer: c.payer,
    success_url: c.successUrl,
    source: c.source,
    created_at: c.createdAt,
    paid_at: c.paidAt,
    settled_at: c.settledAt,
  };
}

/** This app's public address, for links in API responses and webhooks. */
export const appOrigin = () =>
  (
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3100")
  ).replace(/\/$/, "");

/** The checkout object the developer API returns and webhooks carry. */
export function apiCheckout(c: Checkout) {
  return {
    object: "checkout",
    id: c.id,
    url: `${appOrigin()}/c/${c.id}`,
    status: c.status,
    title: c.title,
    amount: c.amount,
    currency: c.currency,
    markup_pct: c.markupPct,
    total: Math.round(total(c) * 100) / 100,
    client_reference: c.clientReference,
    success_url: c.successUrl,
    metadata: c.metadata,
    payment: c.paidAt
      ? {
          asset: c.asset,
          amount: c.paidAmount,
          naira: c.amountNgn,
          rate_ngn: c.rateNgn,
          coingecko_rate_ngn: c.marketRateNgn,
          signature: c.signature,
          payer: c.payer,
        }
      : null,
    created_at: c.createdAt,
    paid_at: c.paidAt,
    settled_at: c.settledAt,
  };
}
