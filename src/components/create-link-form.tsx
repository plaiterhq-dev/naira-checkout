"use client";

import { useEffect, useState } from "react";
import { ASSETS, CURRENCIES, formatAsset, type AssetCode, type CurrencyCode } from "@/lib/currencies";
import { MARKUP_MAX_PCT } from "@/lib/quote";
import { useMerchant } from "./merchant";
import { linksChanged } from "./seller-shell";
import { Busy, button, Card, field, IconCheck, IconRate, IconTag, IconWallet, Stat, StatGrid } from "./ui";
import { useFlash } from "@/lib/use-flash";

/** The partner refuses USDC deposits below this (seen as "amount is less than the minimum 2 USDC"). */
const PARTNER_MIN_USDC = 2;
/** The partner quotes at its own rate, which has run about 7% above Coingecko's, so warn with about 5% to spare. */
const MIN_HEADROOM = 1.12;

type Prices = Record<AssetCode, { fiat: number; usd: number; updatedAt: number }>;

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const groupDigits = (s: string) => {
  const [whole, dec] = s.replace(/,/g, "").split(".");
  const w = whole ? Number(whole).toLocaleString("en-NG") : "";
  return dec !== undefined ? `${w}.${dec.slice(0, 2)}` : w;
};

export function CreateLinkForm() {
  const { merchant } = useMerchant();
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>(merchant?.currency ?? "NGN");
  const [markupOn, setMarkupOn] = useState((merchant?.markup_pct ?? 0) > 0);
  const [markupPct, setMarkupPct] = useState(String(merchant?.markup_pct || 3));
  const [prices, setPrices] = useState<{ currency: CurrencyCode; p: Prices } | null>(null);
  const [ngn, setNgn] = useState<Prices | null>(null);
  const [rateError, setRateError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useFlash<boolean>(false);

  // Naira prices, to show what the merchant receives after conversion.
  useEffect(() => {
    let live = true;
    fetch("/api/rate?currency=NGN")
      .then((r) => r.json())
      .then((d) => live && d.prices && setNgn(d.prices))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    fetch(`/api/rate?currency=${currency}`)
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        if (d.error) setRateError(d.error);
        else {
          setRateError("");
          setPrices({ currency, p: d.prices });
        }
      })
      .catch(() => live && setRateError("Couldn't load Coingecko's rates."));
    return () => {
      live = false;
    };
  }, [currency]);

  const p = prices?.currency === currency ? prices.p : null;
  const amount = Number(price.replace(/,/g, ""));
  const pct = markupOn ? Math.min(MARKUP_MAX_PCT, Math.max(0, Number(markupPct) || 0)) : 0;
  const total = amount > 0 ? amount * (1 + pct / 100) : 0;
  const pay = (a: AssetCode) => (p && total > 0 ? Math.ceil((total / p[a].fiat) * 10 ** (ASSETS[a].stable ? 2 : 6)) / 10 ** (ASSETS[a].stable ? 2 : 6) : 0);
  const sym = CURRENCIES[currency].symbol;
  const naira = currency === "NGN" ? total : p && ngn ? total * (ngn.USDC.fiat / p.USDC.fiat) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setLink("");
    setCopied(false);
    try {
      const res = await fetch("/api/checkouts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, amount, currency, markup_pct: pct }),
      });
      const d = await res.json();
      if (!res.ok) setError(d.error ?? "Something went wrong.");
      else {
        setLink(d.url);
        linksChanged();
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="reveal space-y-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block space-y-2 sm:col-span-2">
          <span className="text-[15px] text-muted">What is it for?</span>
          <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Logo design" />
        </label>
        <label className="block space-y-2">
          <span className="text-[15px] text-muted">Price</span>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-faint">{sym}</span>
            <input
              className={`${field} pl-8`}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(groupDigits(e.target.value.replace(/[^\d.,]/g, "")))}
              placeholder="150,000"
            />
          </div>
        </label>
        <label className="block space-y-2">
          <span className="text-[15px] text-muted">Currency</span>
          <select className={field} value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
            {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
              <option key={c} value={c}>
                {CURRENCIES[c].name} ({c})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rounded-2xl border border-line bg-side p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[15px]">Add a markup</div>
            <div className="text-[13px] text-faint">Adds a little to the price to cover the conversion fee, so you keep your full price.</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={markupOn}
            aria-label="Add a markup"
            onClick={() => setMarkupOn(!markupOn)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${markupOn ? "bg-green" : "bg-card border border-line"}`}
          >
            <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-ink transition-transform ${markupOn ? "translate-x-5" : ""}`} />
          </button>
        </div>
        {markupOn && (
          <label className="flex items-center gap-4 morph-in">
            <input
              type="range"
              min={0}
              max={MARKUP_MAX_PCT}
              step={0.5}
              value={markupPct}
              onChange={(e) => setMarkupPct(e.target.value)}
              className="flex-1 accent-green"
            />
            <span className="relative w-24">
              <input
                className={`${field} pr-8 text-right`}
                inputMode="decimal"
                value={markupPct}
                onChange={(e) => setMarkupPct(e.target.value.replace(/[^\d.]/g, ""))}
                aria-label="Markup percentage"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-faint">%</span>
            </span>
          </label>
        )}
      </div>

      <Card title="What happens when they pay" info="Estimates at Coingecko's live rates. The buyer's exact amount is set when they pick a coin.">
        {rateError ? (
          <p className="p-6 text-[15px] text-red">{rateError}</p>
        ) : (
          <StatGrid>
            <Stat icon={<IconTag />} label="Price" value={amount > 0 ? n(total, total % 1 ? 2 : 0) : "0"} sup={sym} sub={pct > 0 ? `+${n(pct, pct % 1 ? 1 : 0)}% markup` : undefined} />
            <Stat icon={<IconRate />} label="You get" value={naira > 0 ? n(naira, 0) : "0"} sup="₦" sub={currency === "NGN" ? undefined : "Estimated"} />
            <Stat icon={<IconWallet />} label="Buyer pays about" value={n(pay("USDC"))} sub="USDC or USDT" />
            <Stat icon={<IconWallet />} label="Or in SOL" value={pay("SOL") ? formatAsset(pay("SOL"), "SOL").replace(" SOL", "") : "0"} sub={p ? `${sym}${p.SOL.fiat >= 10_000 ? `${Math.round(p.SOL.fiat / 1000)}k` : n(p.SOL.fiat, 0)} per SOL` : undefined} />
          </StatGrid>
        )}
      </Card>

      {p && pay("USDC") > 0 && pay("USDC") < PARTNER_MIN_USDC * MIN_HEADROOM ? (
        <p className="text-[13px] text-red flash">
          Buyers may not be able to pay this in USDC: our conversion partner takes at least {PARTNER_MIN_USDC} USDC per payment, at its own rate. Keep the total above about{" "}
          {sym}
          {n(Math.ceil((PARTNER_MIN_USDC * MIN_HEADROOM * p.USDC.fiat) / (currency === "NGN" ? 100 : 1)) * (currency === "NGN" ? 100 : 1), 0)}.
        </p>
      ) : null}

      {error && <p className="text-[15px] text-red flash">{error}</p>}

      {link ? (
        <div className="rounded-2xl border border-green/30 bg-side p-5 space-y-4 morph-in">
          <div className="text-[15px]">
            Your link is ready <span className="text-faint">· send it to your customer</span>
          </div>
          <p className="text-[13px] text-faint break-all">{link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))} className={button.primary}>
              {copied ? (
                <span className="flash inline-flex items-center gap-1.5">
                  <IconCheck />
                  Copied
                </span>
              ) : (
                "Copy link"
              )}
            </button>
            <a href={link} className={button.ghost}>
              Open checkout
            </a>
            <button
              type="button"
              onClick={() => {
                setLink("");
                setTitle("");
                setPrice("");
              }}
              className={button.ghost}
            >
              Make another
            </button>
          </div>
        </div>
      ) : (
        <button disabled={busy || !title.trim() || !(amount > 0)} className={`${button.primary} w-full h-12`}>
          {busy ? <Busy>Creating…</Busy> : "Create payment link"}
        </button>
      )}
    </form>
  );
}
