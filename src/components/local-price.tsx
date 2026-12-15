"use client";

import { useEffect, useState } from "react";
import { CURRENCIES, formatMoney, isCurrency, type CurrencyCode } from "@/lib/currencies";

/**
 * Prices in the buyer's own currency. A buyer in London sees "about £10.50" under a naira price. The rates come
 * from Coingecko (what one USDC costs in each currency); the buyer's currency comes from their browser, or
 * from the picker on the store page.
 */

const KEY = "ck_buyer_currency";
const EVENT = "checkout:buyer-currency";
const EURO = ["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"];

function guess(): CurrencyCode {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = tag.split("-")[1]?.toUpperCase();
    if (!region) continue;
    if (region === "NG") return "NGN";
    if (region === "GB") return "GBP";
    if (region === "ZA") return "ZAR";
    if (region === "US") return "USD";
    if (EURO.includes(region)) return "EUR";
  }
  return "USD";
}

let ratesPromise: Promise<Record<CurrencyCode, number> | null> | null = null;
const loadRates = () =>
  (ratesPromise ??= fetch("/api/rates")
    .then((r) => r.json())
    .then((d) => (d.rates as Record<CurrencyCode, number>) ?? null)
    .catch(() => null)
    .then((r) => {
      if (!r) ratesPromise = null; // try again next time instead of keeping the failure
      return r;
    }));

/** The buyer's currency (saved choice, else a guess from the browser), kept in step across the page. */
export function useBuyerCurrency(): [CurrencyCode | null, (c: CurrencyCode) => void] {
  const [cur, setCur] = useState<CurrencyCode | null>(null);
  useEffect(() => {
    const read = () => {
      const saved = localStorage.getItem(KEY);
      setCur(isCurrency(saved) ? saved : guess());
    };
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  const choose = (c: CurrencyCode) => {
    localStorage.setItem(KEY, c);
    window.dispatchEvent(new Event(EVENT));
  };
  return [cur, choose];
}

/** An amount converted to the buyer's currency, e.g. "about £10.50"; nothing when it's already theirs. */
export function useLocalPrice(amount: number, currency: CurrencyCode): string | null {
  const [buyer] = useBuyerCurrency();
  const [rates, setRates] = useState<Record<CurrencyCode, number> | null>(null);
  useEffect(() => {
    let live = true;
    loadRates().then((r) => live && setRates(r));
    return () => {
      live = false;
    };
  }, []);
  if (!buyer || buyer === currency || !rates || !(amount > 0)) return null;
  const v = (amount * rates[buyer]) / rates[currency];
  return `about ${formatMoney(v, buyer, v >= 100 ? 0 : 2)}`;
}

export function LocalPrice({ amount, currency, className }: { amount: number; currency: CurrencyCode; className?: string }) {
  const text = useLocalPrice(amount, currency);
  return text ? <span className={className}>{text}</span> : null;
}

/** "Show prices in" picker for the store page. */
export function CurrencyPicker({ compact = false }: { compact?: boolean }) {
  const [cur, choose] = useBuyerCurrency();
  if (!cur) return null;
  return (
    <label className="inline-flex items-center gap-2 text-[14px] text-faint">
      <span className={compact ? "sr-only" : undefined}>Show prices in</span>
      <select
        value={cur}
        onChange={(e) => isCurrency(e.target.value) && choose(e.target.value)}
        className="rounded-lg border border-line bg-side px-2 h-9 text-[14px] text-ink outline-none focus:border-faint"
      >
        {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
          <option key={c} value={c}>
            {compact ? c : CURRENCIES[c].name}
          </option>
        ))}
      </select>
    </label>
  );
}
