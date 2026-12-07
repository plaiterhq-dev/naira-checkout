"use client";

import { useEffect, useMemo, useState } from "react";
import { rememberSeller, saveLink } from "@/lib/recent-links";
import { computeQuote, MARKUP_MAX_PCT } from "@/lib/quote";
import { button, Card, field, IconRate, IconTag, IconWallet, Stat, StatGrid } from "./ui";

type Rate = { ngnPerUsdc: number; updatedAt: number };

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const groupDigits = (s: string) => {
  const [whole, dec] = s.replace(/,/g, "").split(".");
  const w = whole ? Number(whole).toLocaleString("en-NG") : "";
  return dec !== undefined ? `${w}.${dec.slice(0, 2)}` : w;
};

export function CreateLinkForm() {
  const [seller, setSeller] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [markupOn, setMarkupOn] = useState(false);
  const [markupPct, setMarkupPct] = useState("3");
  const [rate, setRate] = useState<Rate | null>(null);
  const [rateError, setRateError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/rate")
      .then((r) => r.json())
      .then((d) => (d.error ? setRateError(d.error) : setRate(d)))
      .catch(() => setRateError("Couldn't load the naira rate."));
  }, []);

  const priceNgn = Number(price.replace(/,/g, ""));
  const preview = useMemo(() => {
    if (!rate || !(priceNgn > 0)) return null;
    return computeQuote(priceNgn, rate.ngnPerUsdc, { enabled: markupOn, pct: Number(markupPct) });
  }, [rate, priceNgn, markupOn, markupPct]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setLink("");
    setCopied(false);
    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seller, title, priceNgn, markup: { enabled: markupOn, pct: Number(markupPct) } }),
      });
      const d = await res.json();
      if (!res.ok) setError(d.error ?? "Something went wrong.");
      else {
        setLink(d.url);
        saveLink({ url: d.url, title: d.terms.title, priceNgn: d.terms.priceNgn, createdAt: d.terms.createdAt });
        rememberSeller(d.terms.seller);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-[15px] text-muted">What is it for?</span>
          <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Logo design" />
        </label>
        <label className="block space-y-2">
          <span className="text-[15px] text-muted">Price in naira</span>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-faint">₦</span>
            <input
              className={`${field} pl-8`}
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(groupDigits(e.target.value.replace(/[^\d.,]/g, "")))}
              placeholder="150,000"
            />
          </div>
        </label>
        <label className="block space-y-2 sm:col-span-2">
          <span className="text-[15px] text-muted">Your Solana wallet</span>
          <input
            className={field}
            value={seller}
            onChange={(e) => setSeller(e.target.value)}
            placeholder="Where the USDC goes"
            spellCheck={false}
            autoComplete="off"
          />
        </label>
      </div>

      <div className="rounded-2xl border border-line bg-side p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[15px]">Add a markup</div>
            <div className="text-[13px] text-faint">
              Covers the gap between the Coingecko rate and the rate you sell USDC at.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={markupOn}
            aria-label="Add a markup"
            onClick={() => setMarkupOn(!markupOn)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${markupOn ? "bg-green" : "bg-card border border-line"}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-ink transition-transform ${markupOn ? "translate-x-5" : ""}`}
            />
          </button>
        </div>
        {markupOn && (
          <label className="flex items-center gap-4">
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

      <Card title="What your buyer sees" info="Rates come from Coingecko and are fixed for 10 minutes when the buyer opens the link.">
        {rateError ? (
          <p className="p-6 text-[15px] text-red">{rateError}</p>
        ) : (
          <StatGrid>
            <Stat icon={<IconTag />} label="Price" value={priceNgn > 0 ? n(priceNgn, 0) : "0"} sup="₦" sub="Your naira price" />
            <Stat icon={<IconRate />} label="Coingecko rate" value={rate ? n(rate.ngnPerUsdc) : "…"} sup="₦" sub="per USDC, live" />
            <Stat
              icon={<IconRate />}
              label="Markup"
              value={`${preview ? n(preview.markupPct, preview.markupPct % 1 ? 1 : 0) : markupOn ? markupPct || "0" : "0"}%`}
              sub={preview && preview.markupPct > 0 ? `+${n(preview.markupUsdc)} USDC` : "Off"}
            />
            <Stat icon={<IconWallet />} label="You receive" value={preview ? n(preview.totalUsdc) : "0.00"} sub="USDC, about" />
          </StatGrid>
        )}
      </Card>

      {error && <p className="text-[15px] text-red">{error}</p>}

      {link ? (
        <div className="rounded-2xl border border-line bg-side p-5 space-y-4">
          <div className="text-[15px]">
            Your link is ready <span className="text-faint">· the buyer gets a fresh rate, held for 10 minutes</span>
          </div>
          <p className="text-[13px] text-faint break-all">{link}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
              className={button.primary}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <a href={link} className={button.ghost}>
              Open checkout
            </a>
            <button type="button" onClick={() => setLink("")} className={button.ghost}>
              Make another
            </button>
          </div>
        </div>
      ) : (
        <button disabled={busy} className={`${button.primary} w-full h-12`}>
          {busy ? "Creating…" : "Create payment link"}
        </button>
      )}
    </form>
  );
}
