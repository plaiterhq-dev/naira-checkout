"use client";

import { createContext, use, useCallback, useEffect, useState } from "react";
import type { CurrencyCode } from "@/lib/currencies";
import { Busy, button, field, Thiing } from "./ui";

export type MerchantView = {
  id: string;
  email: string;
  handle: string | null;
  name: string | null;
  currency: CurrencyCode;
  markup_pct: number;
  busha_recipient_id: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_last4: string | null;
  demo: boolean;
};

type Ctx = {
  merchant: MerchantView | null;
  loading: boolean;
  refresh: () => Promise<void>;
  setMerchant: (m: MerchantView | null) => void;
};

const MerchantContext = createContext<Ctx | null>(null);

export function MerchantProvider({ children }: { children: React.ReactNode }) {
  const [merchant, setMerchant] = useState<MerchantView | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    const d = await fetch("/api/me").then((r) => r.json()).catch(() => ({ merchant: null }));
    setMerchant(d.merchant ?? null);
    setLoading(false);
  }, []);
  useEffect(() => {
    let live = true;
    fetch("/api/me")
      .then((r) => r.json())
      .catch(() => ({ merchant: null }))
      .then((d) => {
        if (!live) return;
        setMerchant(d.merchant ?? null);
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, []);
  return <MerchantContext value={{ merchant, loading, refresh, setMerchant }}>{children}</MerchantContext>;
}

export function useMerchant() {
  const c = use(MerchantContext);
  if (!c) throw new Error("useMerchant needs a MerchantProvider");
  return c;
}

/** Email sign-in: enter your email, then the 6-digit code we send. No password, no crypto wallet. */
export function SignInCard({ title = "Sign in", note }: { title?: string; note?: string }) {
  const { setMerchant } = useMerchant();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState<"" | "code" | "verify" | "demo">("");
  const [error, setError] = useState("");
  const [demoOn, setDemoOn] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/auth/demo")
      .then((r) => r.json())
      .then((d) => live && setDemoOn(Boolean(d.enabled)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  async function tryDemo() {
    setBusy("demo");
    setError("");
    const { ok, d } = await post("/api/auth/demo", {});
    setBusy("");
    if (!ok) return setError(d.error ?? "The demo account isn't available.");
    setMerchant(d.merchant);
  }

  const post = (url: string, body: unknown) =>
    fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
      .catch(() => ({ ok: false, d: { error: "Network error. Try again." } }));

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy("code");
    setError("");
    const { ok, d } = await post("/api/auth/code", { email });
    setBusy("");
    if (!ok) return setError(d.error ?? "Couldn't send the code.");
    setSent(true);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy("verify");
    setError("");
    const { ok, d } = await post("/api/auth/verify", { email, code });
    setBusy("");
    if (!ok) return setError(d.error ?? "That code didn't work.");
    setMerchant(d.merchant);
  }

  return (
    <div className="reveal rounded-2xl border border-line bg-side p-6 space-y-5">
      <div className="space-y-1">
        <div className="text-[15px]">{title}</div>
        <p className="text-[13px] text-faint">
          {note ?? "Sell to customers who pay in crypto. You get naira in your bank. No wallet or crypto knowledge needed."}
        </p>
      </div>
      {!sent ? (
        <form onSubmit={sendCode} className="flex flex-col sm:flex-row gap-3">
          <input
            className={field}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@yourshop.com"
            aria-label="Email"
          />
          <button disabled={busy !== "" || !email.includes("@")} className={`${button.primary} h-11 whitespace-nowrap`}>
            {busy === "code" ? <Busy>Sending…</Busy> : "Email me a code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3 morph-in">
          <div className="flex items-center gap-3">
            <Thiing name="envelope" size={48} />
            <p className="text-[14px] text-muted">
              We sent a 6-digit code to <span className="text-ink">{email}</span>.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              className={field}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              aria-label="Sign-in code"
              autoFocus
            />
            <button disabled={busy !== "" || code.length !== 6} className={`${button.primary} h-11 whitespace-nowrap`}>
              {busy === "verify" ? <Busy>Checking…</Busy> : "Sign in"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setCode("");
            }}
            className="text-[13px] text-faint underline underline-offset-2 hover:text-muted"
          >
            Use another email
          </button>
        </form>
      )}
      {error && <p className="text-[14px] text-red flash">{error}</p>}
      {demoOn && !sent && (
        <div className="border-t border-line pt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[13px] text-faint">Judging or just looking? Use the demo merchant account, no email needed.</span>
          <button type="button" disabled={busy !== ""} onClick={tryDemo} className={button.ghost}>
            {busy === "demo" ? <Busy>Opening the demo…</Busy> : "Try the demo account"}
          </button>
        </div>
      )}
    </div>
  );
}

export async function signOutMerchant() {
  await fetch("/api/auth/signout", { method: "POST" });
}
