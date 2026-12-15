"use client";

/** The merchant's payments list with totals, payout status and each rate set against Coingecko's market rate. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { formatAsset, formatMoney, shortAmount, type AssetCode, type CurrencyCode } from "@/lib/currencies";
import { useMerchant } from "./merchant";
import { RateChart } from "./rate-chart";
import { Card, CardSkeleton, EmptyState, IconRate, IconReceipt, IconTag, IconWallet, Stat, StatGrid } from "./ui";

type Payment = {
  id: string;
  title: string;
  currency: CurrencyCode;
  total: number;
  asset: AssetCode;
  paid: number;
  naira: number;
  rate: number;
  market_rate: number;
  paid_at: string | null;
  source: string;
  status: string;
  payout: string | null;
};
type Data = { payments: Payment[]; history: [number, number][]; bank: boolean; error?: string };

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const source: Record<string, string> = { link: "Link", store: "Store", api: "API" };
const payoutLabel: Record<string, [string, string]> = {
  delivered: ["In your bank", "text-green"],
  processing: ["On its way", "text-muted"],
  awaiting_bank: ["Add your bank", "text-red"],
  failed: ["Payout failed", "text-red"],
  check: ["Being checked", "text-muted"],
};
/** How far the rate the buyer got was from Coingecko's market rate, in percent (negative: below market). */
const spread = (p: Payment) => (p.market_rate > 0 ? ((p.rate - p.market_rate) / p.market_rate) * 100 : 0);

export function PaymentsView() {
  const { merchant } = useMerchant();
  const demo = Boolean(merchant?.demo);
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/api/payments")
      .then((r) => r.json())
      .catch(() => ({ error: "Couldn't load payments." }))
      .then((d: Data) => live && setData(d));
    return () => {
      live = false;
    };
  }, []);

  if (!data) return <CardSkeleton label="Loading payments" />;
  if (data.error) return <p className="text-[15px] text-red">{data.error}</p>;

  const { payments, history, bank } = data;
  const naira = payments.reduce((s, p) => s + p.naira, 0);
  const inBank = payments.filter((p) => p.payout === "delivered").reduce((s, p) => s + p.naira, 0);
  const avgSpread = payments.length ? payments.reduce((s, p) => s + spread(p), 0) / payments.length : 0;

  return (
    <div className="reveal space-y-8">
      {!bank &&
        (demo ? (
          <div className="rounded-2xl border border-line bg-side p-5 space-y-1">
            <div className="text-[15px]">This is the demo store, so no bank account is linked.</div>
            <p className="text-[13px] text-faint">
              Payments still confirm on Solana and get a receipt. Their naira is held by our conversion partner and isn’t sent to a bank.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-side p-5 flex flex-wrap items-center justify-between gap-3 text-[15px]">
            <span>Add your bank account so we can send your naira.</span>
            <Link href="/store#bank" className="underline underline-offset-2 text-muted hover:text-ink">
              Add bank account
            </Link>
          </div>
        ))}

      <Card title="All payments" info="Buyers paid in crypto; our conversion partner turned it into naira for your bank. Rates are compared with Coingecko's market rate.">
        <StatGrid>
          <Stat icon={<IconReceipt />} label="Payments" value={String(payments.length)} />
          <Stat icon={<IconTag />} label="Naira earned" value={n(naira, 0)} sup="₦" />
          <Stat icon={<IconWallet />} label="In your bank" value={n(inBank, 0)} sup="₦" sub={!bank ? (demo ? "Demo, not paid out" : "Waiting for your bank") : naira - inBank > 0 ? `₦${shortAmount(naira - inBank)} on its way` : "All paid out"} />
          <Stat icon={<IconRate />} label="Rate vs Coingecko" value={payments.length ? `${avgSpread >= 0 ? "+" : ""}${n(avgSpread, 1)}%` : "–"} />
        </StatGrid>
      </Card>

      <Card title="Naira per USDC, last 90 days" info="Coingecko's naira price of USDC. Green markers are your USDC and USDT payments at the rate they converted at.">
        <RateChart
          history={history}
          symbol="₦"
          currencyName="naira"
          payments={payments
            .filter((p) => p.asset !== "SOL" && p.paid_at)
            .map((p) => ({ t: Math.floor(new Date(p.paid_at!).getTime() / 1000), rate: p.rate, price: p.naira }))}
        />
      </Card>

      <section className="space-y-3">
        <h2 className="text-[15px]">
          Receipts <span className="text-faint">{payments.length}</span>
        </h2>
        {payments.length === 0 ? (
          <EmptyState thiing="emptyWallet" title="No payments yet" hint="Share a link or your store to get paid." />
        ) : (
          <div className="rounded-2xl border border-line bg-side overflow-x-auto">
            <table className="w-full text-[15px]">
              <thead className="text-[13px] text-faint text-left">
                <tr className="border-b border-line">
                  <th className="font-normal px-5 h-11">Date</th>
                  <th className="font-normal px-5">For</th>
                  <th className="font-normal px-5 text-right">Buyer paid</th>
                  <th className="font-normal px-5 text-right">You get</th>
                  <th className="font-normal px-5">Payout</th>
                  <th className="font-normal px-5" />
                </tr>
              </thead>
              <tbody className="reveal-list">
                {payments.map((p, i) => {
                  const [label, tone] =
                    !bank && demo && p.payout === "awaiting_bank" ? ["Held, demo store", "text-muted"] : (payoutLabel[p.payout ?? ""] ?? ["Pending", "text-muted"]);
                  const s = spread(p);
                  return (
                    <tr key={p.id} style={{ "--i": i } as React.CSSProperties} className="border-b border-line last:border-0 hover:bg-card/60">
                      <td className="px-5 h-14 text-muted whitespace-nowrap">
                        {p.paid_at ? new Date(p.paid_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "…"}
                      </td>
                      <td className="px-5 max-w-[220px]">
                        <div className="truncate">{p.title}</div>
                        <div className="text-[13px] text-faint">
                          {source[p.source] ?? p.source} · {formatMoney(p.total, p.currency, p.total % 1 ? 2 : 0)}
                        </div>
                      </td>
                      <td className="px-5 text-right whitespace-nowrap">{p.asset ? formatAsset(p.paid, p.asset) : "…"}</td>
                      <td className="px-5 text-right whitespace-nowrap">
                        <div>₦{n(p.naira, 0)}</div>
                        <div className="text-[13px] text-faint">
                          {s >= 0 ? "+" : ""}
                          {n(s, 1)}% vs market
                        </div>
                      </td>
                      <td className={`px-5 whitespace-nowrap ${tone}`}>{label}</td>
                      <td className="px-5 text-right">
                        <a className="text-[13px] text-muted underline underline-offset-2 hover:text-ink" href={`/r/${p.id}`}>
                          Receipt
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
