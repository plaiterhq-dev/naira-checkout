"use client";

/** The signed-in merchant in React context, plus the sign-in, sign-up, demo and set-password cards and sign-out. */
import { createContext, use, useCallback, useEffect, useState } from "react";
import type { CurrencyCode } from "@/lib/currencies";
import { Busy, button, field, Thiing } from "./ui";

export type MerchantView = {
  id: string;
  email: string;
  handle: string | null;
  name: string | null;
  tagline: string | null;
  currency: CurrencyCode;
  markup_pct: number;
  partner_recipient_id: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_last4: string | null;
  demo: boolean;
  needs_password: boolean;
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

/** Sign in, or create an account, with an email and password. No crypto wallet. */
export function SignInCard({ note }: { note?: string }) {
  const { setMerchant } = useMerchant();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<"" | "auth" | "demo">("");
  const [error, setError] = useState("");
  const [demoOn, setDemoOn] = useState(false);
  const [signupsOpen, setSignupsOpen] = useState(true);
  const signup = mode === "signup";

  useEffect(() => {
    let live = true;
    fetch("/api/auth/demo")
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        setDemoOn(Boolean(d.enabled));
        setSignupsOpen(d.signups !== false);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const post = (url: string, body: unknown) =>
    fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
      .catch(() => ({ ok: false, d: { error: "Network error. Try again." } }));

  async function tryDemo() {
    setBusy("demo");
    setError("");
    const { ok, d } = await post("/api/auth/demo", {});
    setBusy("");
    if (!ok) return setError(d.error ?? "The demo account isn't available.");
    setMerchant(d.merchant);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy("auth");
    setError("");
    const { ok, d } = await post(signup ? "/api/auth/signup" : "/api/auth/signin", { email, password });
    setBusy("");
    if (!ok) return setError(d.error ?? (signup ? "Couldn't create your account." : "Couldn't sign you in."));
    setMerchant(d.merchant);
  }

  const switchTo = (m: "signin" | "signup") => {
    setMode(m);
    setError("");
  };
  const tab = (m: "signin" | "signup", label: string) => (
    <button
      type="button"
      aria-pressed={mode === m}
      onClick={() => switchTo(m)}
      className={`press flex-1 h-9 rounded-lg text-[14px] ${mode === m ? "bg-card text-ink" : "text-faint hover:text-muted"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="reveal mx-auto w-full max-w-[440px] rounded-2xl border border-line bg-side p-7 space-y-6">
      <div className="flex flex-col items-center text-center gap-3">
        <Thiing name="shop" size={56} />
        <div className="space-y-1">
          <h1 className="text-[22px] leading-tight">{signup ? (signupsOpen ? "Create your account" : "Sign-ups are paused") : "Welcome back"}</h1>
          <p className="text-[13px] text-faint">
            {(!signup && note) || "Sell to customers who pay in crypto. You get naira in your bank. No wallet or crypto knowledge needed."}
          </p>
        </div>
      </div>

      {demoOn && (
        <div className="morph-in rounded-xl border border-line bg-card p-4 flex items-center gap-3">
          <Thiing name="key" size={40} />
          <div className="flex-1 min-w-0">
            <p className="text-[14px]">Judging Checkout?</p>
            <p className="text-[13px] text-faint">Open the demo merchant account in one click. No sign-up needed.</p>
          </div>
          <button type="button" disabled={busy !== ""} onClick={tryDemo} className={`${button.primary} shrink-0`}>
            {busy === "demo" ? <Busy>Opening…</Busy> : "Open demo"}
          </button>
        </div>
      )}

      <div role="group" aria-label="Sign in or create an account" className="flex gap-1 rounded-xl border border-line p-1">
        {tab("signin", "Sign in")}
        {tab("signup", "Create account")}
      </div>

      {signup && !signupsOpen ? (
        <div className="morph-in rounded-xl border border-line bg-card px-5 py-6 flex flex-col items-center text-center gap-3">
          <Thiing name="hourglass" size={48} />
          <p className="text-[15px]">We&rsquo;re not taking new accounts yet</p>
          <p className="text-[13px] text-faint">
            Checkout is a hackathon demo running on real payments, so we&rsquo;re not taking new sign-ups yet.
            {demoOn ? " Open the demo account above to look around." : ""}
          </p>
          <button type="button" onClick={() => switchTo("signin")} className="text-[13px] text-muted underline underline-offset-2 hover:text-ink">
            Back to sign in
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-muted">Email</span>
            <input
              className={field}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourshop.com"
              required
            />
          </label>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[13px]">
              <label htmlFor="ck-password" className="text-muted">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-pressed={show}
                className="text-faint hover:text-muted underline underline-offset-2"
              >
                {show ? "Hide password" : "Show password"}
              </button>
            </div>
            <input
              id="ck-password"
              className={field}
              type={show ? "text" : "password"}
              autoComplete={signup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={signup ? "At least 8 characters" : "Your password"}
              minLength={signup ? 8 : undefined}
              maxLength={200}
              required
            />
          </div>
          {error && (
            <p role="alert" className="text-[14px] text-red flash">
              {error}
            </p>
          )}
          <button disabled={busy !== "" || !email.includes("@") || password.length < (signup ? 8 : 1)} className={`${button.primary} w-full h-11`}>
            {busy === "auth" ? <Busy>{signup ? "Creating your account…" : "Signing in…"}</Busy> : signup ? "Create account" : "Sign in"}
          </button>
          <p className="text-center text-[13px] text-faint">
            {signup ? "Already have an account? " : "New to Checkout? "}
            <button type="button" onClick={() => switchTo(signup ? "signin" : "signup")} className="text-muted underline underline-offset-2 hover:text-ink">
              {signup ? "Sign in" : "Create an account"}
            </button>
          </p>
        </form>
      )}
    </div>
  );
}

/** Shown to an account from before passwords while its old session lasts, so it can still sign in later. */
export function SetPasswordCard() {
  const { merchant, setMerchant } = useMerchant();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!merchant?.needs_password) return null;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await fetch("/api/auth/password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) })
      .then(async (x) => ({ ok: x.ok, d: await x.json().catch(() => ({})) }))
      .catch(() => ({ ok: false, d: { error: "Network error. Try again." } }));
    setBusy(false);
    if (!r.ok) return setError(r.d.error ?? "Couldn't save your password.");
    setMerchant(r.d.merchant);
  }
  return (
    <form onSubmit={save} className="reveal mb-6 rounded-2xl border border-line bg-side px-5 py-4 flex items-start gap-4">
      <Thiing name="key" size={44} />
      <div className="flex-1 min-w-0 space-y-3">
        <div className="space-y-1">
          <div className="text-[15px]">Set a password</div>
          <p className="text-[13px] text-faint">Sign-in now uses a password. Set one so you can sign in again after this session ends.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              className={`${field} pr-16`}
              type={show ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              aria-label="New password"
              minLength={8}
              maxLength={200}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 px-2 rounded-md text-[13px] text-faint hover:text-muted"
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
          <button disabled={busy || password.length < 8} className={`${button.primary} h-11 whitespace-nowrap`}>
            {busy ? <Busy>Saving…</Busy> : "Save password"}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-[14px] text-red flash">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

export async function signOutMerchant() {
  await fetch("/api/auth/signout", { method: "POST" });
}
