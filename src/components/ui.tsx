/** Small shared pieces in the reference style. */

import Link from "next/link";

/** The orb from the logo, used as a small chip (card headers). */
export function Mark() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/orb.svg" alt="" className="h-5 w-5" />;
}

/** Full logo: orb plus the Checkout wordmark (white, made for the dark background). Links home. */
export function Logo() {
  return (
    <Link href="/" className="press shrink-0 rounded-md hover:opacity-80" aria-label="Checkout, make a payment link">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="Checkout" className="h-[22px] w-auto" />
    </Link>
  );
}

export function Dot() {
  return <span className="text-faint">·</span>;
}

export function TopBar({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="h-[70px] md:h-[86px] shrink-0 border-b border-line px-5 md:px-6 flex items-center justify-between gap-4 whitespace-nowrap">
      <div className="flex items-center gap-3 text-[15px] min-w-0">{children}</div>
      {right && <div className="flex items-center gap-3">{right}</div>}
    </header>
  );
}

export function Stat({
  label,
  value,
  sup,
  sub,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  sup?: string;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="bg-side p-5 md:p-7 flex flex-col min-h-[200px] md:min-h-[255px]">
      <div className="h-5 text-muted">{icon}</div>
      <div className="mt-5 text-[15px] text-muted">{label}</div>
      <div className="mt-auto pt-8 md:pt-10 flex items-start gap-1">
        {sup && <span className="figure text-[18px] md:text-[22px] text-ink pt-0.5">{sup}</span>}
        <span className="figure text-[34px] md:text-[44px] text-ink">{value}</span>
      </div>
      {/* The line is always there, empty or not, so numbers line up across a row. */}
      <div
        title={typeof sub === "string" ? sub : undefined}
        className="mt-3 md:mt-4 h-[18px] md:h-[22px] leading-[18px] md:leading-[22px] text-[13px] md:text-[15px] text-muted whitespace-nowrap overflow-hidden text-ellipsis"
      >
        {sub}
      </div>
    </div>
  );
}

/** Hairline grid of stats, as in the reference's performance card. */
export function StatGrid({ children }: { children: React.ReactNode }) {
  // Four across only when the card itself is wide enough, so labels and sub-lines never squeeze.
  return (
    <div className="@container">
      <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-px bg-line">{children}</div>
    </div>
  );
}

export function Attribution() {
  return (
    <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="text-[13px] text-faint hover:text-muted">
      Data by Coingecko API
    </a>
  );
}

export function Card({
  title,
  info,
  icon,
  children,
}: {
  title: React.ReactNode;
  info?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-side overflow-hidden">
      <div className="px-6 h-[70px] flex items-center gap-2.5 border-b border-line text-[15px]">
        {icon ?? <Mark />}
        <span>{title}</span>
        {info && (
          <span
            title={info}
            className="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-faint text-[10px] text-paper"
          >
            i
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

export const button = {
  primary:
    "press inline-flex items-center justify-center gap-2 rounded-lg bg-ink text-paper h-10 px-4 text-[15px] font-medium hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-ink",
  ghost:
    "press inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-card text-ink h-10 px-4 text-[15px] hover:border-white/15 hover:bg-[#2a2926] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-line disabled:hover:bg-card",
};

/** A small ring that spins inside a busy button. */
export function Spinner() {
  return <span className="spinner" aria-hidden />;
}

/** Button text while it works: spinner plus a short line. */
export function Busy({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Spinner />
      <span>{children}</span>
    </>
  );
}

/** A shimmering placeholder block. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

/** Placeholder in the shape of a card with a stat grid, for pages still loading. */
export function CardSkeleton({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="space-y-8">
      <span className="sr-only">{label}…</span>
      <Skeleton className="h-4 w-48 mx-auto" />
      <div className="rounded-2xl border border-line bg-side overflow-hidden">
        <div className="px-6 h-[70px] flex items-center gap-3 border-b border-line">
          <Skeleton className="h-5 w-5 rounded-full" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="@container">
          <div className="grid grid-cols-2 @2xl:grid-cols-4 gap-px bg-line">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="bg-side p-5 md:p-7 min-h-[200px] md:min-h-[255px] flex flex-col">
                <Skeleton className="h-5 w-5" />
                <Skeleton className="mt-5 h-4 w-16" />
                <Skeleton className="mt-auto h-10 w-24" />
                <Skeleton className="mt-4 h-3 w-28" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <Skeleton className="h-28 w-full rounded-2xl" />
    </div>
  );
}

/** Placeholder rows for lists and tables. */
export function RowsSkeleton({ rows = 4, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  );
}

export const field =
  "w-full rounded-xl border border-line bg-side px-4 h-11 text-[15px] text-ink outline-none focus:border-faint";

/* Line icons, 18px, stroke in the reference's thin style. */
const I = (d: string) =>
  function Icon() {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
      </svg>
    );
  };
export const IconTag = I("M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z M7.5 7.5h.01");
export const IconRate = I("M3 17l6-6 4 4 8-8 M15 7h6v6");
export const IconWallet = I("M3 7a2 2 0 0 1 2-2h13v4 M3 7v10a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Z M16 14h.01");
export const IconClock = I("M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z");
export const IconLink = I("M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1 M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1");
export const IconReceipt = I("M6 3h12v18l-3-2-3 2-3-2-3 2V3Z M9 8h6 M9 12h6");
export const IconPlus = I("M12 5v14 M5 12h14");
export const IconCheck = I("M5 12l5 5L20 7");
export const IconStore = I("M4 9l1.5-5h13L20 9 M4 9v11h16V9 M4 9h16 M9 20v-6h6v6");
export const IconCode = I("M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16");

/** A naira change since payment: green up, red down, neutral when it rounds to nothing. */
export function Change({ pct, suffix }: { pct: number; suffix?: string }) {
  const flat = Math.abs(pct) < 0.05;
  return (
    <span className={flat ? "text-muted" : pct > 0 ? "text-green" : "text-red"}>
      {flat ? "" : pct > 0 ? "↑ " : "↓ "}
      {Math.abs(pct).toFixed(1)}%{suffix && <span className="text-muted"> {suffix}</span>}
    </span>
  );
}
