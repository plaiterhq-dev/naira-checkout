"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Payment } from "@/lib/receipt";
import { rememberSeller, useSeller } from "@/lib/recent-links";
import { RateChart } from "./rate-chart";
import { button, Card, Change, field, IconReceipt, IconRate, IconTag, IconWallet, Stat, StatGrid } from "./ui";
import { WalletAvatar } from "./wallet-avatar";

type Data = { payments: Payment[]; rate: { ngnPerUsdc: number; updatedAt: number }; history: [number, number][]; error?: string };

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function PaymentsView({ seller }: { seller: string }) {
  const router = useRouter();
  const remembered = useSeller();
  const [input, setInput] = useState("");
  const [data, setData] = useState<{ seller: string; res: Data } | null>(null);

  // No address in the URL: use the wallet this device last created a link for.
  useEffect(() => {
    if (!seller && remembered) router.replace(`/payments?seller=${remembered}`);
  }, [seller, remembered, router]);

  useEffect(() => {
    if (!seller) return;
    let live = true;
    fetch(`/api/payments?seller=${seller}`)
      .then((r) => r.json())
      .catch(() => ({ error: "Couldn't load payments." }))
      .then((res: Data) => {
        if (!live) return;
        setData({ seller, res });
        if (!res.error) rememberSeller(seller);
      });
    return () => {
      live = false;
    };
  }, [seller]);

  const res = data?.seller === seller ? data.res : null;

  const form = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (input.trim()) router.push(`/payments?seller=${input.trim()}`);
      }}
      className="flex gap-2"
    >
      <input
        className={field}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={seller ? short(seller) : "Your Solana wallet address"}
        spellCheck={false}
        autoComplete="off"
        aria-label="Seller wallet address"
      />
      <button className={`${button.ghost} h-11 shrink-0`}>{seller ? "Switch" : "Show payments"}</button>
    </form>
  );

  if (!seller) {
    return (
      <div className="space-y-4">
        <p className="text-[15px] text-muted">Enter the wallet your links pay into. Payments are read from the chain.</p>
        {form}
      </div>
    );
  }

  if (!res) return <div className="space-y-6">{form}<p className="text-[15px] text-faint">Reading payments from Solana…</p></div>;
  if (res.error) return <div className="space-y-6">{form}<p className="text-[15px] text-red">{res.error}</p></div>;

  const { payments, rate, history } = res;
  const totalUsdc = payments.reduce((s, p) => s + p.sellerReceivedUsdc, 0);
  // Naira value on the day each payment landed: USDC received × the rate on its receipt (includes any markup).
  const totalNgnThen = payments.reduce((s, p) => s + p.sellerReceivedUsdc * (p.memo?.r ?? 0), 0);
  const totalNgnNow = totalUsdc * rate.ngnPerUsdc;
  const change = totalNgnThen > 0 ? ((totalNgnNow - totalNgnThen) / totalNgnThen) * 100 : null;

  return (
    <div className="space-y-8">
      {form}

      <Card icon={<WalletAvatar address={seller} />} title={`Paid to ${short(seller)}`} info="Totals of every checkout payment this wallet has received, valued at the rate on each receipt and at today's Coingecko rate.">
        <StatGrid>
          <Stat icon={<IconReceipt />} label="Payments" value={String(payments.length)} sub="Checkout receipts" />
          <Stat icon={<IconWallet />} label="Received" value={n(totalUsdc)} sub="USDC" />
          <Stat icon={<IconTag />} label="Naira when paid" value={n(totalNgnThen, 0)} sup="₦" sub="At each receipt's rate" />
          <Stat
            icon={<IconRate />}
            label="Worth today"
            value={n(totalNgnNow, 0)}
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

      <Card title="Naira rate, last 90 days" info="Coingecko's naira price of USDC. Green markers are your payments, at the rate on their receipt.">
        <RateChart
          history={history}
          payments={payments
            .filter((p) => p.memo && p.blockTime)
            .map((p) => ({ t: p.blockTime!, rate: p.memo!.r, ngn: p.memo!.ngn, usdc: p.sellerReceivedUsdc }))}
        />
      </Card>

      <section className="space-y-3">
        <h2 className="text-[15px]">
          Receipts <span className="text-faint">{payments.length}</span>
        </h2>
        {payments.length === 0 ? (
          <p className="text-[15px] text-faint">No checkout payments to this wallet yet.</p>
        ) : (
          <div className="rounded-2xl border border-line bg-side overflow-x-auto">
            <table className="w-full text-[15px]">
              <thead className="text-[13px] text-faint text-left">
                <tr className="border-b border-line">
                  <th className="font-normal px-5 h-11">Date</th>
                  <th className="font-normal px-5 text-right">Price</th>
                  <th className="font-normal px-5 text-right">Rate used</th>
                  <th className="font-normal px-5 text-right">Received</th>
                  <th className="font-normal px-5 text-right">Worth today</th>
                  <th className="font-normal px-5" />
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const now = p.sellerReceivedUsdc * rate.ngnPerUsdc;
                  const then = p.sellerReceivedUsdc * (p.memo?.r ?? 0);
                  const d = then > 0 ? ((now - then) / then) * 100 : 0;
                  return (
                    <tr key={p.signature} className="border-b border-line last:border-0">
                      <td className="px-5 h-12 text-muted whitespace-nowrap">
                        {p.blockTime ? new Date(p.blockTime * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "…"}
                      </td>
                      <td className="px-5 text-right whitespace-nowrap">₦{n(p.memo?.ngn ?? 0, 0)}</td>
                      <td className="px-5 text-right text-muted whitespace-nowrap">₦{n(p.memo?.r ?? 0)}</td>
                      <td className="px-5 text-right whitespace-nowrap">{n(p.sellerReceivedUsdc)} USDC</td>
                      <td className="px-5 text-right whitespace-nowrap">
                        ₦{n(now, 0)}{" "}
                        <span className="text-[13px]"><Change pct={d} /></span>
                      </td>
                      <td className="px-5 text-right">
                        <a className="text-[13px] text-muted underline underline-offset-2 hover:text-ink" href={`/r/${p.signature}`}>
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
