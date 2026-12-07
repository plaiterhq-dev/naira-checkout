"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { Quote } from "@/lib/checkout";
import { formatNgn } from "@/lib/quote";
import { PayWithWallet, type Paid } from "./pay-with-wallet";
import { PaidReceipt } from "./paid-receipt";
import { PayPill, type Sending } from "./pay-pill";
import {
  button,
  Card,
  Dot,
  IconClock,
  IconRate,
  IconTag,
  IconWallet,
  Stat,
  StatGrid,
} from "./ui";

const n = (v: number, d = 2) =>
  new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  }).format(v);

export function Checkout({
  token,
  title,
  priceNgn,
  seller,
}: {
  token: string;
  title: string;
  priceNgn: number;
  seller: string;
}) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [paid, setPaid] = useState<Paid | null>(null);
  const [phase, setPhase] = useState<"pay" | "out" | "in">("pay");
  const [pill, setPill] = useState<Sending | null>(null);
  const [today] = useState(() =>
    new Date().toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "short",
    }),
  );

  const load = () =>
    fetchQuote(token).then((r) => {
      setError(r.error ?? "");
      if (r.quote) setQuote(r.quote);
    });

  useEffect(() => {
    fetchQuote(token).then((r) => {
      setError(r.error ?? "");
      if (r.quote) setQuote(r.quote);
    });
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, [token]);

  function onSending(s: { signature: string; image: string | null } | null) {
    setPill(
      s && quote
        ? { ...s, usdc: quote.totalUsdc, seller, state: "sending" }
        : null,
    );
  }

  // The paid moment: the pill turns to "Sent", the checkout blurs out under a glow, the receipt sharpens in.
  function onPaid(p: Paid) {
    setPaid(p);
    setPhase("out");
    setPill((x) => x && { ...x, state: "sent" });
    setTimeout(() => setPhase("in"), 420);
    setTimeout(() => setPill((x) => x && { ...x, state: "leaving" }), 9000);
    setTimeout(() => setPill(null), 9300);
  }

  // Dev only: ?demo=paid plays the paid moment with a past devnet payment, to check or film it without paying.
  const [demo] = useState(
    () =>
      process.env.NODE_ENV === "development" &&
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("demo") === "paid",
  );
  const hasQuote = Boolean(quote);
  const demoSend = useEffectEvent((signature: string) =>
    onSending({ signature, image: null }),
  );
  const demoPaid = useEffectEvent((signature: string) =>
    onPaid({ signature, symbol: "USDC", inAmount: null }),
  );
  useEffect(() => {
    if (!demo || !hasQuote) return;
    const sig =
      "39pWysWQRUVf5WNd17u6gtfJdHcKP5P2p4PsCPu6ggFfkgcHpfQboAtgYheMvLTGNDotz967rRBkZrLk9kS26VNT";
    const a = setTimeout(() => demoSend(sig), 1500);
    const b = setTimeout(() => demoPaid(sig), 4500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [demo, hasQuote]);

  const left = quote ? Math.max(0, quote.expiresAt - now) : 0;
  const expired = Boolean(quote) && left === 0;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  const showReceipt = paid && quote && phase !== "out";

  // One stable tree, so the glow and the pill keep playing while the checkout swaps for the receipt.
  return (
    <div className="glow-host">
      {phase !== "pay" && <span className="glow-sweep" />}
      {showReceipt ? (
        <div className={phase === "in" ? "morph-in" : ""}>
          <PaidReceipt
            paid={paid}
            quote={quote}
            title={title}
            priceNgn={priceNgn}
            seller={seller}
          />
        </div>
      ) : (
        <div className={`space-y-8 ${phase === "out" ? "morph-out" : ""}`}>
          <p className="text-center text-[15px]">
            <span className="text-faint">{today}</span> <Dot />{" "}
            <span>Payment request</span>
          </p>

          <Card
            title={title}
            info="The naira price is converted to USDC at Coingecko's rate, held for 10 minutes."
          >
            <StatGrid>
              <Stat
                icon={<IconTag />}
                label="Price"
                value={n(priceNgn, 0)}
                sup="₦"
                sub="Set by the seller"
              />
              <Stat
                icon={<IconRate />}
                label="Coingecko rate"
                value={quote ? n(quote.ngnPerUsdc) : "…"}
                sup="₦"
                sub="per USDC"
              />
              <Stat
                icon={<IconWallet />}
                label="Seller receives"
                value={quote ? n(quote.totalUsdc) : "…"}
                sub={
                  quote && quote.markupPct > 0 ? (
                    <>Incl. {quote.markupPct}% markup</>
                  ) : (
                    "USDC, exact"
                  )
                }
              />
              <Stat
                icon={<IconClock />}
                label="Rate held"
                value={quote ? clock : "…"}
                sub={
                  expired ? (
                    <span className="text-red">Expired</span>
                  ) : quote ? (
                    <>
                      Rate of{" "}
                      {new Date(quote.rateUpdatedAt * 1000).toLocaleTimeString(
                        [],
                        { hour: "numeric", minute: "2-digit" },
                      )}
                    </>
                  ) : (
                    "Minutes left"
                  )
                }
              />
            </StatGrid>
          </Card>

          {error && <p className="text-[15px] text-red">{error}</p>}

          {quote &&
            (expired ? (
              <button
                onClick={load}
                className={`${button.primary} w-full h-12`}
              >
                Get a new rate
              </button>
            ) : (
              <PayWithWallet
                link={token}
                quote={quote}
                onPaid={onPaid}
                onSending={onSending}
                priceNgnLabel={formatNgn(priceNgn, 0)}
              />
            ))}
        </div>
      )}
      {pill && <PayPill s={pill} />}
    </div>
  );
}

async function fetchQuote(
  token: string,
): Promise<{ quote?: Quote; error?: string }> {
  try {
    const res = await fetch(`/api/quote?link=${encodeURIComponent(token)}`);
    const d = await res.json();
    return res.ok
      ? { quote: d }
      : { error: d.error ?? "Couldn't get a quote." };
  } catch {
    return { error: "Couldn't get a quote." };
  }
}
