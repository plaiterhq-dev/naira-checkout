"use client";

/** The buyer's checkout: pick a coin, then pay a deposit address by QR or from a connected Solana wallet, and watch it confirm. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocalPrice } from "./local-price";
import QRCode from "qrcode";
import { VersionedTransaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { ASSET_CODES, CURRENCIES, formatAsset, formatPayable, payableText, shortAmount, type AssetCode, type CurrencyCode } from "@/lib/currencies";
import { PayPill, type Sending } from "./pay-pill";
import { Busy, button, Card, CardSkeleton, Dot, IconCheck, IconClock, IconCopy, IconRate, IconTag, IconWallet, Skeleton, Spinner, Stat, StatGrid, Thiing } from "./ui";
import { useFlash } from "@/lib/use-flash";

type CheckoutView = {
  id: string;
  title: string;
  currency: CurrencyCode;
  markup_pct: number;
  total: number;
  status: "open" | "paid" | "settled" | "expired" | "failed";
  amount_ngn: number | null;
  asset: AssetCode | null;
  paid_amount: number | null;
  rate_ngn: number | null;
  market_rate_ngn: number | null;
  signature: string | null;
  success_url: string | null;
  paid_at: string | null;
};
type DepositView = {
  id: string;
  asset: AssetCode;
  address: string;
  amount: number;
  amount_ngn: number;
  rate_ngn: number;
  market_rate_ngn: number;
  status: string;
  seen_signature: string | null;
  expires_at: string;
  pay_url: string;
};
type Market = {
  amountNgn: number;
  rateUpdatedAt: number;
  coins: Record<AssetCode, { amount: number; marketRateNgn: number; usd: number; enabled: boolean; reason?: string }>;
};
type Loaded = {
  checkout: CheckoutView;
  deposit: DepositView | null;
  market: Market | null;
  images: Record<AssetCode, string | null>;
  merchant: { name: string | null; handle: string | null };
};

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.json())
    .catch(() => ({ error: "Network error. Try again." }));
const solscan = (sig: string) =>
  `https://solscan.io/tx/${sig}${(process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "").includes("devnet") ? "?cluster=devnet" : ""}`;

export function PayCheckout({ id }: { id: string }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [picking, setPicking] = useState<AssetCode | null>(null);
  const [pickError, setPickError] = useState("");
  const [phase, setPhase] = useState<"pay" | "out" | "in">("pay");
  const [pill, setPill] = useState<Sending | null>(null);
  const [today] = useState(() => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" }));
  const wasOpen = useRef<boolean | null>(null);

  const apply = useCallback((d: Loaded) => {
    const paid = d.checkout.status === "paid" || d.checkout.status === "settled";
    const name = d.merchant.name || d.merchant.handle || "the merchant";
    if (paid && wasOpen.current === true && d.deposit) {
      // The paid moment: the pill turns to "Sent", the checkout blurs out under a glow, the receipt sharpens in.
      wasOpen.current = false;
      setPhase("out");
      setPill((p) => ({
        label: formatPayable(d.deposit!.amount, d.deposit!.asset),
        to: name,
        image: d.images[d.deposit!.asset],
        ...p,
        href: `/r/${d.checkout.id}`,
        state: "sent",
      }));
      setTimeout(() => {
        setData(d);
        setPhase("in");
      }, 420);
      setTimeout(() => setPill((x) => x && { ...x, state: "leaving" }), 9000);
      setTimeout(() => setPill(null), 9300);
      return;
    }
    wasOpen.current = !paid;
    // Coins seen arriving on Solana: show the pill while the payment service confirms.
    if (!paid && d.deposit?.seen_signature) {
      setPill(
        (p) =>
          p ?? {
            label: formatPayable(d.deposit!.amount, d.deposit!.asset),
            to: name,
            href: solscan(d.deposit!.seen_signature!),
            image: d.images[d.deposit!.asset],
            state: "sending",
          },
      );
    }
    setData(d);
  }, []);

  const load = useCallback(async () => {
    const r = await fetch(`/api/checkouts/${id}`)
      .then((x) => x.json())
      .catch(() => ({ error: "Couldn't load this payment." }));
    if (r.error) setError(r.error);
    else {
      setError("");
      apply(r);
    }
  }, [id, apply]);

  // First load and a one-second clock for the countdown.
  useEffect(() => {
    let live = true;
    fetch(`/api/checkouts/${id}`)
      .then((x) => x.json())
      .catch(() => ({ error: "Couldn't load this payment." }))
      .then((r) => {
        if (!live) return;
        if (r.error) setError(r.error);
        else apply(r);
      });
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [id, apply]);

  // While it's open: check every 4 seconds once there's an address, otherwise refresh prices every 30.
  const open = data?.checkout.status === "open";
  const hasDeposit = ["pending", "processing", "funds_received"].includes(data?.deposit?.status ?? "") || Boolean(data?.deposit?.seen_signature);
  useEffect(() => {
    if (!open) return;
    const t = setInterval(load, hasDeposit ? 4000 : 30000);
    return () => clearInterval(t);
  }, [open, hasDeposit, load]);

  async function pick(a: AssetCode) {
    setPicking(a);
    setPickError("");
    const r = await post(`/api/checkouts/${id}/deposit`, { asset: a });
    setPicking(null);
    if (r.error) return setPickError(r.error);
    setData((d) => (d ? { ...d, deposit: r.deposit } : d));
  }

  // The price in the buyer's own currency (Coingecko rates); a hook, so it runs before the early returns.
  const local = useLocalPrice(data?.checkout.total ?? 0, data?.checkout.currency ?? "NGN");

  if (error) return <p className="text-[15px] text-red">{error}</p>;
  if (!data) return <CardSkeleton label="Loading the payment" />;

  const c = data.checkout;
  const paid = c.status === "paid" || c.status === "settled";
  const sym = CURRENCIES[c.currency].symbol;
  const d = data.deposit && !paid && data.deposit.status !== "rejected" ? data.deposit : null;
  const left = d ? Math.max(0, Math.floor((new Date(d.expires_at).getTime() - now) / 1000)) : 0;
  // Once the partner has the coins, the address's countdown no longer matters: keep showing progress.
  const arrived = Boolean(d && (d.status === "processing" || d.status === "funds_received"));
  const live = Boolean(d && ((d.status === "pending" && left > 0) || arrived || d.seen_signature));
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const spread = d ? ((d.rate_ngn - d.market_rate_ngn) / d.market_rate_ngn) * 100 : 0;
  const naira = d?.amount_ngn ?? data.market?.amountNgn ?? null;

  return (
    <div className="glow-host">
      {phase !== "pay" && <span className="glow-sweep" />}
      {paid ? (
        <div className={phase === "in" ? "morph-in" : ""}>
          <PaidView c={c} merchant={data.merchant.name || data.merchant.handle || "the merchant"} />
        </div>
      ) : (
        <div className={`reveal space-y-8 ${phase === "out" ? "morph-out" : ""}`}>
          <p className="text-center text-[15px]">
            <span className="text-faint">{today}</span> <Dot /> <span>Payment request</span>
          </p>

          <Card title={c.title} info="Pay in crypto on Solana. The merchant receives naira in their bank.">
            <StatGrid>
              <Stat
                icon={<IconTag />}
                label="Price"
                value={n(c.total, c.total % 1 ? 2 : 0)}
                sup={sym}
                sub={
                  local
                    ? `${local.replace(/^about/, "About")}${c.markup_pct > 0 ? ` · +${c.markup_pct}% markup` : ""}`
                    : c.currency !== "NGN" && naira
                      ? `About ₦${shortAmount(naira)}`
                      : c.markup_pct > 0
                        ? `+${c.markup_pct}% markup`
                        : undefined
                }
              />
              <Stat
                icon={<IconWallet />}
                label="You pay"
                value={d ? formatPayable(d.amount, d.asset).replace(` ${d.asset}`, "") : "…"}
                sub={d ? `${d.asset} on Solana` : "Pick a coin"}
              />
              <Stat
                icon={<IconRate />}
                label="Rate"
                value={d ? n(d.rate_ngn) : data.market ? n(data.market.coins.USDC.marketRateNgn) : "…"}
                sup="₦"
                sub={d ? `${spread >= 0 ? "+" : ""}${n(spread, 1)}% vs market` : "Coingecko rate"}
              />
              <Stat
                icon={<IconClock />}
                label="Time left"
                value={d ? clock : "…"}
                sub={d && !live ? <span className="text-red">Address expired</span> : d ? undefined : "After you pick"}
              />
            </StatGrid>
          </Card>

          {data.market && (
            <div className="space-y-3">
              <div className="text-[15px] text-muted">Pay with</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ASSET_CODES.map((a) => {
                  const x = data.market!.coins[a];
                  const on = d?.asset === a;
                  // The picked coin shows the exact amount the partner quoted; the others an estimate at Coingecko's rate.
                  const exact = on && live ? d : null;
                  return (
                    <button
                      key={a}
                      type="button"
                      disabled={!x.enabled || picking !== null}
                      onClick={() => pick(a)}
                      title={x.reason}
                      className={`text-left rounded-2xl border p-4 ${
                        !x.enabled ? "opacity-40 border-line cursor-not-allowed" : `lift press ${on ? "border-ink/40 bg-card" : "border-line bg-side hover:bg-card"}`
                      } ${picking !== null && picking !== a ? "opacity-60" : ""}`}
                    >
                      <div className="flex items-center gap-2.5 text-[15px]">
                        {data.images[a] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={data.images[a]!} alt="" className="h-6 w-6 rounded-full" />
                        ) : (
                          <span className="h-6 w-6 rounded-full bg-card" />
                        )}
                        {a}
                        {on && (
                          <span className="ml-auto text-green flash">
                            <IconCheck />
                          </span>
                        )}
                      </div>
                      <div className="mt-3 text-[15px]">
                        {picking === a ? (
                          <span className="inline-flex items-center gap-2 text-muted">
                            <Spinner /> Getting an address…
                          </span>
                        ) : exact ? `Exactly ${formatPayable(exact.amount, a)}` : `About ${formatAsset(x.amount, a)}`}
                      </div>
                      <div className="text-[13px] text-faint">
                        {!x.enabled
                          ? a === "SOL" ? "Not available yet" : "Paused: off its $1 peg"
                          : exact
                            ? `At ₦${n(exact.rate_ngn, a === "SOL" ? 0 : 2)}, our partner's rate`
                            : `Estimate at ₦${n(x.marketRateNgn, a === "SOL" ? 0 : 2)}, Coingecko`}
                      </div>
                    </button>
                  );
                })}
              </div>
              {pickError && <p className="text-[14px] text-red flash">{pickError}</p>}
            </div>
          )}

          {d ? (
            live ? (
              <DepositPanel d={d} checkoutId={c.id} />
            ) : (
              <Expired d={d} busy={picking !== null} onRenew={() => pick(d.asset)} />
            )
          ) : (
            <p className="text-center text-[13px] text-faint">Pick a coin to get a payment address. You’ll have a few minutes to send it.</p>
          )}

          <p className="text-center text-[13px] text-faint">
            New to paying in crypto?{" "}
            <a href="/help" target="_blank" rel="noreferrer" className="text-muted underline underline-offset-2 hover:text-ink">
              Read the step-by-step guide
            </a>
          </p>
        </div>
      )}
      {pill && <PayPill s={pill} />}
    </div>
  );
}

/** The address, amount and QR the buyer pays to, with a live status line. */
function DepositPanel({ d, checkoutId }: { d: DepositView; checkoutId: string }) {
  const [qr, setQr] = useState({ url: "", img: "" });
  const [copied, setCopied] = useFlash<"" | "amount" | "address">("");
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(d.pay_url, { margin: 1, width: 440, color: { dark: "#141412", light: "#ffffff" } }).then((img) => live && setQr({ url: d.pay_url, img }));
    return () => {
      live = false;
    };
  }, [d.pay_url]);
  const copy = (what: "amount" | "address", text: string) => navigator.clipboard.writeText(text).then(() => setCopied(what));
  const amountText = payableText(d.amount, d.asset);

  return (
    <div className="rounded-2xl border border-line bg-side p-6 space-y-6">
      <div className="grid gap-6 sm:grid-cols-[220px_1fr] items-start">
        <div className="rounded-xl bg-white p-2 w-[220px] h-[220px] mx-auto sm:mx-0">
          {qr.url === d.pay_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr.img} alt={`QR code to pay ${amountText} ${d.asset}`} className="h-full w-full morph-in" />
          ) : (
            <Skeleton className="h-full w-full" />
          )}
        </div>
        <div className="space-y-5 min-w-0">
          <div className="space-y-1.5">
            <div className="text-[13px] text-faint">Send exactly</div>
            <div className="flex items-center gap-3">
              <span className="text-[24px] leading-tight">{formatPayable(d.amount, d.asset)}</span>
              <CopyIcon done={copied === "amount"} label="Copy amount" onClick={() => copy("amount", amountText)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[13px] text-faint">To this address</div>
            <div className="flex items-start gap-3">
              <span className="text-[15px] break-all flex-1 min-w-0">{d.address}</span>
              <CopyIcon done={copied === "address"} label="Copy address" onClick={() => copy("address", d.address)} />
            </div>
          </div>
          <span className="sr-only" aria-live="polite">
            {copied ? "Copied" : ""}
          </span>
          <p className="text-[13px] text-faint">
            Only {d.asset} on the Solana network. Scan with Phantom, Solflare or any Solana wallet, or send from an exchange.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <Status d={d} />
        <WalletPay d={d} checkoutId={checkoutId} />
      </div>
    </div>
  );
}

function Status({ d }: { d: DepositView }) {
  if (d.status === "processing" || d.status === "funds_received")
    return (
      <span className="inline-flex items-center gap-2 text-[14px]">
        <span className="h-2 w-2 rounded-full bg-green animate-pulse" />
        Payment received, converting…
      </span>
    );
  if (d.seen_signature)
    return (
      <span className="inline-flex items-center gap-2 text-[14px]">
        <span className="h-2 w-2 rounded-full bg-green animate-pulse" />
        Seen on Solana, confirming…{" "}
        <a className="text-faint underline underline-offset-2" href={solscan(d.seen_signature)} target="_blank" rel="noreferrer">
          View
        </a>
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2 text-[14px] text-muted">
      <span className="h-2 w-2 rounded-full bg-faint animate-pulse" />
      Waiting for your payment
    </span>
  );
}

/** For desktop buyers with a browser wallet: one click sends the exact amount to the deposit address. */
function WalletPay({ d, checkoutId }: { d: DepositView; checkoutId: string }) {
  const { publicKey, sendTransaction, connecting } = useWallet();
  const { connection } = useConnection();
  const { setVisible } = useWalletModal();
  const [step, setStep] = useState<"idle" | "building" | "signing" | "sent">("idle");
  const [err, setErr] = useState("");
  async function pay() {
    if (!publicKey) return setVisible(true);
    setErr("");
    setStep("building");
    const built = await post(`/api/checkouts/${checkoutId}/pay`, { deposit: d.id, payer: publicKey.toBase58() });
    if (built.error) {
      setErr(built.error);
      return setStep("idle");
    }
    try {
      setStep("signing");
      const tx = VersionedTransaction.deserialize(Uint8Array.from(atob(built.tx), (ch) => ch.charCodeAt(0)));
      await sendTransaction(tx, connection, { maxRetries: 3 });
      setStep("sent");
    } catch (e) {
      const msg = (e as Error).message || "";
      setErr(/reject|declin|cancel/i.test(msg) ? "You cancelled in your wallet. Nothing was sent." : `Your wallet couldn't send it. ${msg}`);
      setStep("idle");
    }
  }
  if (step === "sent" || d.seen_signature) return null;
  return (
    <div className="flex flex-col items-end gap-1">
      <button onClick={pay} disabled={step !== "idle" || connecting} className={button.ghost}>
        {connecting ? (
          <Busy>Connecting…</Busy>
        ) : step === "building" ? (
          <Busy>Preparing…</Busy>
        ) : step === "signing" ? (
          <Busy>Approve in your wallet…</Busy>
        ) : publicKey ? (
          `Pay ${formatPayable(d.amount, d.asset)} from this wallet`
        ) : (
          "Pay from a browser wallet"
        )}
      </button>
      {err && <span className="text-[13px] text-red flash">{err}</span>}
    </div>
  );
}

function Expired({ d, busy, onRenew }: { d: DepositView; busy: boolean; onRenew: () => void }) {
  return (
    <div className="rounded-2xl border border-line bg-side p-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <Thiing name="hourglass" size={56} />
        <div className="space-y-1">
          <div className="text-[15px]">This address expired</div>
          <p className="text-[13px] text-faint">Don’t send to it any more. Get a fresh address and amount.</p>
        </div>
      </div>
      <button onClick={onRenew} disabled={busy} className={button.primary}>
        {busy ? <Busy>Getting an address…</Busy> : `Get a new ${d.asset} address`}
      </button>
    </div>
  );
}

const withId = (url: string, id: string) => {
  const u = new URL(url);
  u.searchParams.set("checkout_id", id);
  return u.toString();
};

function PaidView({ c, merchant }: { c: CheckoutView; merchant: string }) {
  const when = c.paid_at
    ? new Date(c.paid_at).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : "";
  return (
    <div className="space-y-8">
      <div className="flex flex-col items-center gap-4">
        <Thiing name="partyPopper" size={104} className="pop-in" />
        <p className="text-center text-[15px]">
          <span className="text-faint">{when}</span> <Dot /> <span className="text-green">Paid</span>
        </p>
      </div>

      <Card title={c.title} info="Your payment arrived and was converted for the merchant. Market is Coingecko’s rate.">
        <StatGrid>
          <Stat icon={<IconTag />} label="Price" value={n(c.total, c.total % 1 ? 2 : 0)} sup={CURRENCIES[c.currency].symbol} />
          <Stat
            icon={<IconWallet />}
            label="You paid"
            value={c.paid_amount && c.asset ? formatAsset(c.paid_amount, c.asset).replace(` ${c.asset}`, "") : "…"}
            sub={c.asset ?? ""}
          />
          <Stat icon={<IconRate />} label="Rate" value={c.rate_ngn ? n(c.rate_ngn) : "…"} sup="₦" sub={c.rate_ngn && c.market_rate_ngn ? vsMarket(c.rate_ngn, c.market_rate_ngn) : ""} />
          <Stat icon={<IconCheck />} label="Status" value="Paid" />
        </StatGrid>
      </Card>
      {c.market_rate_ngn && c.asset ? (
        <p className="-mt-4 text-center text-[13px] text-faint">
          Market rate from Coingecko: ₦{n(c.market_rate_ngn)} per {c.asset}
        </p>
      ) : null}

      <div className={`rounded-2xl border border-line bg-side p-6 flex flex-col gap-4 justify-between ${c.success_url ? "" : "sm:flex-row sm:items-center"}`}>
        <div className="flex items-center gap-3 text-[15px]">
          <span className="text-green">
            <IconCheck />
          </span>
          <span>Paid to {merchant}. Keep your receipt.</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className={`${c.success_url ? button.ghost : button.primary} whitespace-nowrap`} href={`/r/${c.id}`}>
            Open receipt
          </a>
          <a className={`${button.ghost} whitespace-nowrap`} href={`/r/${c.id}/download`} download>
            Download receipt
          </a>
          {c.success_url && (
            <a className={`${button.primary} whitespace-nowrap`} href={withId(c.success_url, c.id)}>
              Return to the shop
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

/** A square copy button: the copy icon, then a green tick for a moment once copied. */
function CopyIcon({ done, label, onClick }: { done: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={done ? "Copied" : label} className={`${button.ghost} shrink-0 w-10 px-0`}>
      {done ? (
        <span aria-hidden className="flash text-green flex">
          <IconCheck />
        </span>
      ) : (
        <span aria-hidden className="text-muted flex">
          <IconCopy />
        </span>
      )}
    </button>
  );
}

/** How far a rate was from Coingecko's market rate, e.g. "+0.4% vs market". */
function vsMarket(rate: number, market: number) {
  const pct = ((rate - market) / market) * 100;
  return `${pct >= 0 ? "+" : ""}${n(pct, 1)}% vs market`;
}
