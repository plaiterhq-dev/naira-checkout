"use client";

import { createContext, use, useEffect, useState } from "react";
import Link from "next/link";
import { CURRENCIES, formatMoney, type CurrencyCode } from "@/lib/currencies";
import { BankCard } from "./bank-card";
import { MerchantProvider, SetPasswordCard, signOutMerchant, SignInCard, useMerchant } from "./merchant";
import { Attribution, button, CardSkeleton, IconCode, IconLink, IconPlus, IconReceipt, IconStore, Logo, Skeleton, Thiing } from "./ui";

type LinkRow = { id: string; title: string; amount: number; currency: CurrencyCode; status: string };

/** Tell the sidebar to reload "Your links" after a link is created or paid. */
export const linksChanged = () => window.dispatchEvent(new Event("checkout:links"));

const short = (v: number, c: CurrencyCode) =>
  v >= 1_000_000
    ? `${CURRENCIES[c].symbol}${(v / 1_000_000).toFixed(1)}m`
    : v >= 10_000
      ? `${CURRENCIES[c].symbol}${Math.round(v / 1000)}k`
      : formatMoney(v, c, v % 1 ? 2 : 0);

export type Section = "new" | "payments" | "store" | "developers";

/** Sidebar layout from the design reference, for the merchant's side of the app. */
export function SellerShell({ children, active = "new" }: { children: React.ReactNode; active?: Section }) {
  return (
    <MerchantProvider>
      <Shell active={active}>{children}</Shell>
    </MerchantProvider>
  );
}

/** SignedIn tells the shell when the page is only the sign-in card or the bank step, so the rail steps aside. */
const GateContext = createContext<(on: boolean) => void>(() => {});

function Shell({ children, active }: { children: React.ReactNode; active: Section }) {
  const { merchant, setMerchant } = useMerchant();
  const [onboarding, setGate] = useState(false);
  const [links, setLinks] = useState<{ owner: string; rows: LinkRow[] } | null>(null);

  const owner = merchant?.id;
  useEffect(() => {
    if (!owner) return;
    let live = true;
    const load = () =>
      fetch("/api/checkouts")
        .then((r) => r.json())
        .then((d) => live && setLinks({ owner, rows: d.checkouts ?? [] }))
        .catch(() => {});
    load();
    window.addEventListener("checkout:links", load);
    return () => {
      live = false;
      window.removeEventListener("checkout:links", load);
    };
  }, [owner]);
  const rows = links && links.owner === owner ? links.rows : [];

  const nav = (href: string, key: Section, icon: React.ReactNode, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`press group flex items-center gap-3 h-10 px-3 rounded-xl text-[15px] ${active === key ? "bg-card" : "text-muted hover:text-ink hover:bg-card"}`}
    >
      <span className={`transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 ${active === key ? "text-ink" : "text-muted"}`}>{icon}</span>
      {label}
    </Link>
  );

  // Sign-in, sign-up and the bank step stand on their own, without the app's navigation.
  if (onboarding)
    return (
      <GateContext value={setGate}>
        <div className="min-h-screen flex flex-col">
          <header className="h-[70px] md:h-[86px] shrink-0 px-5 md:px-6 flex items-center justify-between gap-4">
            <Logo />
            <Attribution />
          </header>
          {/* The page's own top bar names an app section, which means nothing before sign-in. */}
          <div className="flex-1 flex flex-col [&>header]:hidden">{children}</div>
        </div>
      </GateContext>
    );

  return (
    <GateContext value={setGate}>
    <div className="min-h-screen md:flex">
      <aside className="md:w-[291px] md:shrink-0 md:h-screen md:sticky md:top-0 bg-side border-b md:border-b-0 md:border-r border-line flex flex-col">
        <div className="h-[70px] px-6 flex items-center gap-3 text-[15px]">
          <Logo />
        </div>

        <nav className="px-4 space-y-1 pb-4 border-b border-line">
          {nav("/", "new", <IconPlus />, "New link")}
          {nav("/payments", "payments", <IconReceipt />, "Payments")}
          {nav("/store", "store", <IconStore />, "Store")}
          {nav("/developers", "developers", <IconCode />, "Developers")}
        </nav>

        <div className="hidden md:flex flex-1 min-h-0 flex-col">
          <div className="px-6 pt-5 pb-3 text-[15px]">
            <span>Your links</span> <span className="text-faint">{merchant ? rows.length : ""}</span>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            {merchant && !links ? (
              <div className="space-y-2 px-1" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : !merchant ? (
              <p className="px-3 text-[13px] text-faint">Sign in to see the links you’ve made.</p>
            ) : rows.length === 0 ? (
              <div className="px-3 py-4 flex flex-col items-center text-center gap-2">
                <Thiing name="link" size={48} />
                <p className="text-[13px] text-faint">Links you create appear here.</p>
              </div>
            ) : (
              <div className="reveal-list">
              {rows.map((l, i) => (
                <a
                  key={l.id}
                  href={`/c/${l.id}`}
                  style={{ "--i": i } as React.CSSProperties}
                  className="press flex items-center gap-3 h-10 px-3 rounded-xl text-[15px] hover:bg-card"
                >
                  <span className={l.status === "open" ? "text-faint" : "text-green"}>
                    <IconLink />
                  </span>
                  <span className="flex-1 truncate">{l.title}</span>
                  <span className="text-faint">{short(l.amount, l.currency)}</span>
                </a>
              ))}
              </div>
            )}
          </div>
          {merchant && (
            <div className="px-6 py-4 border-t border-line flex items-center justify-between gap-3 text-[13px]">
              <span className="min-w-0 truncate text-muted">
                {merchant.email}
              </span>
              <button
                onClick={async () => {
                  await signOutMerchant();
                  setMerchant(null);
                }}
                className="shrink-0 text-faint hover:text-muted underline underline-offset-2"
              >
                Sign out
              </button>
            </div>
          )}
          <div className="px-6 h-[70px] border-t border-line flex items-center">
            <Attribution />
          </div>
        </div>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">{children}</div>
    </div>
    </GateContext>
  );
}

/** Set by the sign-up form: the next screen is the bank step, once. */
export const ONBOARD_KEY = "ck_onboard_bank";

/**
 * Shows the sign-in card until a merchant is signed in; right after sign-up, the bank step first. While either shows,
 * the page stands alone without the rail, unless `standalone` is false (a page with public content under the card).
 */
export function SignedIn({
  children,
  note,
  bankBanner = true,
  standalone = true,
}: {
  children: React.ReactNode;
  note?: string;
  bankBanner?: boolean;
  standalone?: boolean;
}) {
  const { merchant, loading } = useMerchant();
  const [skipped, setSkipped] = useState(false);
  // The merchant only loads in the browser (after the skeleton), so sessionStorage is there when this is read.
  const onboarding =
    !skipped && Boolean(merchant && !merchant.demo && !merchant.busha_recipient_id) && typeof window !== "undefined" && Boolean(sessionStorage.getItem(ONBOARD_KEY));
  const gate = standalone && !loading && (!merchant || onboarding);
  const setGate = use(GateContext);
  useEffect(() => {
    setGate(gate);
    return () => setGate(false);
  }, [gate, setGate]);
  useEffect(() => {
    // Once the bank is saved, the step is done for good.
    if (merchant?.busha_recipient_id) sessionStorage.removeItem(ONBOARD_KEY);
  }, [merchant?.busha_recipient_id]);
  const finish = () => {
    sessionStorage.removeItem(ONBOARD_KEY);
    setSkipped(true);
  };
  if (loading) return <CardSkeleton />;
  if (!merchant) return <SignInCard note={note} />;
  if (onboarding) return <BankStep onSkip={finish} />;
  const needsBank = bankBanner && !merchant.demo && !merchant.busha_recipient_id;
  return (
    <>
      <SetPasswordCard />
      {needsBank && (
        <div className="reveal mb-6 rounded-2xl border border-line bg-side px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Thiing name="bank" size={40} />
            <p className="text-[14px] text-muted">Add your bank account so your naira can be paid out. Payments are held and sent as soon as you add it.</p>
          </div>
          <Link href="/store#bank" className={button.ghost}>
            Add bank account
          </Link>
        </div>
      )}
      {children}
    </>
  );
}

/** Step two of sign-up: where the naira goes. Skippable; the banner keeps reminding. */
function BankStep({ onSkip }: { onSkip: () => void }) {
  return (
    <div className="reveal mx-auto w-full max-w-[640px] space-y-6">
      <div className="text-center space-y-2">
        <p className="text-[13px] text-faint">Step 2 of 2</p>
        <h1 className="text-[22px] leading-tight">Where should your naira go?</h1>
        <p className="text-[14px] text-faint">
          Your customers pay in crypto. We convert it and send naira to this account. We check the name on the account before saving it.
        </p>
      </div>
      <BankCard />
      <div className="text-center">
        <button type="button" onClick={onSkip} className="text-[13px] text-faint underline underline-offset-2 hover:text-muted">
          Skip for now, I’ll add it later
        </button>
      </div>
    </div>
  );
}
