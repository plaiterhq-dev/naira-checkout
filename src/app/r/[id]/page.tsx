import type { Metadata } from "next";
import { CURRENCIES, formatAsset, formatPayable } from "@/lib/currencies";
import { confirmedLabel, feeLabel, payoutLabel, readReceipt, type Receipt } from "@/lib/receipt";
import { explorerUrl } from "@/lib/solana";
import { Attribution, button, Card, Dot, IconCheck, IconRate, IconTag, IconWallet, IconReceipt, EmptyState, Logo, Stat, StatGrid, Thiing, TopBar } from "@/components/ui";
import { WalletChip } from "@/components/wallet-avatar";

// Read from our records and the chain on every request.
export const instant = false;

export const metadata: Metadata = { title: "Payment receipt" };

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

export default async function ReceiptPage({ params }: PageProps<"/r/[id]">) {
  const { id } = await params;
  const r = /^chk_[0-9a-f]{24}$/.test(id) ? await readReceipt(id).catch(() => null) : null;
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
        {r ? (
          <ReceiptView r={r} />
        ) : (
          <EmptyState thiing="magnifier" title="We couldn’t find a paid checkout here." hint="Receipts appear once a payment is confirmed." />
        )}
      </main>
    </div>
  );
}

function ReceiptView({ r }: { r: Receipt }) {
  const { checkout: c, deposit: d, chain } = r;
  const total = c.amount * (1 + c.markupPct / 100);
  const spread = ((d.rateNgn - d.marketRateNgn) / d.marketRateNgn) * 100;
  const when = new Date(c.paidAt!).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
  const payout = payoutLabel(r);

  return (
    <div className="reveal space-y-8">
      <div className="flex flex-col items-center gap-3">
        <Thiing name="receipt" size={96} className="pop-in" />
        <p className="text-center text-[15px]">
          <span className="text-faint">{when}</span> <Dot /> <span className="text-green">Paid</span>
        </p>
      </div>

      <Card title={c.title} info="The price, what the buyer sent on Solana, and the naira the merchant receives. Market is Coingecko’s rate.">
        <StatGrid>
          <Stat icon={<IconTag />} label="Price" value={n(total, total % 1 ? 2 : 0)} sup={CURRENCIES[c.currency].symbol} sub={c.markupPct > 0 ? `+${c.markupPct}% markup` : undefined} />
          <Stat icon={<IconWallet />} label="Buyer sent" value={formatPayable(d.amount, d.asset).replace(` ${d.asset}`, "")} sub={`${d.asset} on Solana`} />
          <Stat icon={<IconRate />} label="Rate" value={n(d.rateNgn)} sup="₦" sub={`${spread >= 0 ? "+" : ""}${n(spread, 1)}% vs market`} />
          <Stat icon={<IconReceipt />} label="Merchant gets" value={n(d.amountNgn, 0)} sup="₦" sub={payout} />
        </StatGrid>
      </Card>
      <p className="-mt-4 text-center text-[13px] text-faint">
        Market rate from Coingecko: ₦{n(d.marketRateNgn)} per {d.asset}
      </p>

      <div className="rounded-2xl border border-line bg-side divide-y divide-line text-[15px]">
        <Row label="Paid to" value={r.merchantName ?? "Merchant"} />
        {chain && <Row label="From" value={<WalletChip address={chain.payer} />} />}
        <Row label="Deposit address" value={<WalletChip address={d.address} />} />
        <Row
          label="Checked on Solana"
          value={
            chain ? (
              chain.received + 1e-9 >= d.amount ? (
                <span className="inline-flex items-center gap-1.5 text-green">
                  <IconCheck /> {formatAsset(chain.received, d.asset)} arrived
                </span>
              ) : (
                <span className="text-red">Only {formatAsset(chain.received, d.asset)} arrived in this transaction</span>
              )
            ) : (
              <span className="text-faint">Confirmed by the payment service</span>
            )
          }
        />
        {chain && confirmedLabel(chain) && <Row label="Confirmed on Solana" value={confirmedLabel(chain)} />}
        {chain && feeLabel(chain) && <Row label="Network fee" value={<span>{feeLabel(chain)} <span className="text-faint">· paid by the sender</span></span>} />}
      </div>

      <div className="flex flex-wrap gap-2 justify-center">
        {c.signature && (
          <a className={button.primary} href={explorerUrl("tx", c.signature)} target="_blank" rel="noreferrer">
            View on Solscan
          </a>
        )}
        <a className={button.ghost} href={`/r/${c.id}/download`} download>
          Download receipt
        </a>
        {r.handle && (
          <a className={button.ghost} href={`/s/${r.handle}`}>
            Visit {r.merchantName ?? "the store"}
          </a>
        )}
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
