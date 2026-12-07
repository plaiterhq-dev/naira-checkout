import type { Metadata } from "next";
import { getNgnRate, getSolanaTokenInfo } from "@/lib/coingecko";
import { readReceipt } from "@/lib/receipt";
import { explorerUrl, USDC_MINT } from "@/lib/solana";
import type { ReceiptMemo } from "@/lib/payment";
import type { Payment } from "@/lib/receipt";
import {
  Attribution,
  button,
  Card,
  Change,
  Dot,
  IconCheck,
  IconRate,
  IconReceipt,
  IconTag,
  IconWallet,
  Logo,
  Stat,
  StatGrid,
  TopBar,
} from "@/components/ui";
import { WalletChip } from "@/components/wallet-avatar";

// Read from the chain on every request.
export const instant = false;

export const metadata: Metadata = { title: "Payment receipt · Naira checkout" };

const n = (v: number, d = 2) =>
  new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export default async function ReceiptPage({ params }: PageProps<"/r/[sig]">) {
  const { sig } = await params;
  const valid = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig);
  const r = valid ? await readReceipt(sig).catch(() => null) : null;

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar right={<Attribution />}>
        <Logo />
        <span className="hidden sm:contents">
          <Dot />
          <span className="text-muted">Receipt</span>
        </span>
      </TopBar>
      <main className="flex-1 w-full max-w-[764px] mx-auto px-5 pt-16 pb-24">
        {!r || r.status !== "confirmed" || !r.memo ? (
          <Missing state={!r ? "not found" : r.status === "pending" ? "pending" : r.status === "failed" ? "failed" : "not ours"} />
        ) : (
          <Receipt r={r} memo={r.memo} />
        )}
      </main>
    </div>
  );
}

async function Receipt({ r, memo }: { r: Payment; memo: ReceiptMemo }) {
  const inMint = memo.in === "USDC" ? USDC_MINT : memo.in;
  const [rate, info] = await Promise.all([
    getNgnRate().catch(() => null),
    memo.in === "USDC" ? Promise.resolve({}) : getSolanaTokenInfo([inMint]).catch(() => ({})),
  ]);
  const symbol = memo.in === "USDC" ? "USDC" : ((info as Record<string, { symbol: string }>)[inMint]?.symbol ?? short(inMint));
  const nowNgn = rate ? r.sellerReceivedUsdc * rate.ngnPerUsdc : null;
  // Rate movement only: compare with the received USDC at the receipt's own rate.
  const thenNgn = r.sellerReceivedUsdc * memo.r;
  const change = nowNgn !== null && thenNgn > 0 ? ((nowNgn - thenNgn) / thenNgn) * 100 : null;
  const matches = Math.abs(r.sellerReceivedUsdc - memo.usdc) < 1e-6;
  const when = r.blockTime
    ? new Date(r.blockTime * 1000).toLocaleString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

  return (
    <div className="space-y-8">
      <p className="text-center text-[15px]">
        <span className="text-faint">{when}</span> <Dot /> <span className="text-green">Paid</span>
      </p>

      <Card title="Payment receipt" info="Every figure here is read from the Solana transaction and its memo.">
        <StatGrid>
          <Stat icon={<IconTag />} label="Naira price" value={n(memo.ngn, 0)} sup="₦" sub={memo.m > 0 ? `Plus ${memo.m}% markup` : "Set by the seller"} />
          <Stat
            icon={<IconRate />}
            label="Rate used"
            value={n(memo.r)}
            sup="₦"
            sub={`Coingecko at ${new Date(memo.t * 1000).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}`}
          />
          <Stat icon={<IconWallet />} label="Seller received" value={n(r.sellerReceivedUsdc)} sub="USDC" />
          <Stat
            icon={<IconReceipt />}
            label="Worth today"
            value={nowNgn !== null ? n(nowNgn, 0) : "…"}
            sup="₦"
            sub={
              change === null ? (
                "At today's rate"
              ) : (
                <Change pct={change} suffix="since paid" />
              )
            }
          />
        </StatGrid>
      </Card>

      <div className="rounded-2xl border border-line bg-side divide-y divide-line text-[15px]">
        <Row label="Paid with" value={symbol} />
        <Row label="From" value={<WalletChip address={r.payer} />} />
        <Row label="To" value={<WalletChip address={r.seller} />} />
        <Row
          label="Checked onchain"
          value={
            matches ? (
              <span className="inline-flex items-center gap-1.5 text-green">
                <IconCheck /> Amount matches the memo
              </span>
            ) : (
              <span className="text-red">Amount differs from the memo</span>
            )
          }
        />
      </div>

      <div className="flex flex-wrap gap-2 justify-center">
        <a className={button.primary} href={explorerUrl("tx", r.signature)} target="_blank" rel="noreferrer">
          View on Solscan
        </a>
        <a className={button.ghost} href={`/payments?seller=${r.seller}`}>
          Seller&apos;s payments
        </a>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-6 h-14">
      <span className="text-muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Missing({ state }: { state: "not found" | "pending" | "failed" | "not ours" }) {
  const text = {
    "not found": "We couldn't find this transaction on Solana.",
    pending: "This payment hasn't been confirmed yet. Refresh in a few seconds.",
    failed: "This transaction failed, so no payment was made.",
    "not ours": "This transaction isn't a Naira checkout payment.",
  }[state];
  return (
    <div className="rounded-2xl border border-line bg-side p-8 text-center space-y-2">
      <p className="text-[15px]">{text}</p>
      <p className="text-[13px] text-faint">Receipts are read straight from the chain.</p>
    </div>
  );
}

