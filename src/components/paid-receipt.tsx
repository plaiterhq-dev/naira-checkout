"use client";

import { useState } from "react";
import type { Quote } from "@/lib/checkout";
import { formatToken } from "@/lib/quote";
import type { Paid } from "./pay-with-wallet";
import { button, Card, Dot, IconCheck, IconRate, IconReceipt, IconTag, IconWallet, Stat, StatGrid } from "./ui";
import { WalletChip } from "./wallet-avatar";

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

/** Shown after the chain confirms the payment. */
export function PaidReceipt({
  paid,
  quote,
  title,
  priceNgn,
  seller,
}: {
  paid: Paid;
  quote: Quote;
  title: string;
  priceNgn: number;
  seller: string;
}) {
  const [copied, setCopied] = useState(false);
  const [when] = useState(() => new Date().toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center gap-4">
        <span className="pop-in grid place-items-center h-11 w-11 rounded-full bg-green text-paper">
          <IconCheck />
        </span>
        <p className="text-center text-[15px]">
          <span className="text-faint">{when}</span> <Dot /> <span className="text-green">Paid</span>
        </p>
      </div>

      <Card title={title} info="These figures are written onchain in the payment's memo.">
        <StatGrid>
          <Stat icon={<IconTag />} label="Price" value={n(priceNgn, 0)} sup="₦" sub="Naira price" />
          <Stat icon={<IconWallet />} label="Seller received" value={n(quote.totalUsdc)} sub="USDC, exact" />
          <Stat icon={<IconRate />} label="Rate used" value={n(quote.ngnPerUsdc)} sup="₦" sub="Coingecko, per USDC" />
          <Stat
            icon={<IconReceipt />}
            label="Paid with"
            value={paid.inAmount ? formatToken(paid.inAmount) : n(quote.totalUsdc)}
            sub={paid.symbol}
          />
        </StatGrid>
      </Card>

      <div className="rounded-2xl border border-line bg-side p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div className="flex items-center gap-3 text-[15px]">
          <span className="text-green">
            <IconCheck />
          </span>
          <span>
            Paid to <WalletChip address={seller} className="align-middle" />. The rate receipt is on Solana.
          </span>
        </div>
        <div className="flex gap-2">
          <button
            className={`${button.ghost} whitespace-nowrap`}
            onClick={() => navigator.clipboard.writeText(`${location.origin}/r/${paid.signature}`).then(() => setCopied(true))}
          >
            {copied ? "Copied" : "Copy receipt link"}
          </button>
          <a className={`${button.primary} whitespace-nowrap`} href={`/r/${paid.signature}`}>
            Open receipt
          </a>
        </div>
      </div>
    </div>
  );
}
