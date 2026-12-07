"use client";

import { IconCheck } from "./ui";

export type Sending = {
  signature: string;
  usdc: number;
  seller: string;
  image: string | null;
  state: "sending" | "sent" | "leaving";
};

const usdc = (v: number) =>
  new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);

/** A floating status pill: "Sending … USDC" with a spinner while Solana confirms, then a glow sweep into "Sent". */
export function PayPill({ s }: { s: Sending }) {
  const sent = s.state !== "sending";
  return (
    <div
      className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div
        className={`glow-host pointer-events-auto flex items-center gap-3 h-16 pl-3 pr-3 min-w-[300px] rounded-full border border-white/10 bg-[#2a2927] shadow-[0_12px_40px_rgb(0_0_0/0.45)] overflow-hidden ${
          s.state === "leaving" ? "pill-out" : "pill-in"
        }`}
      >
        {sent && <span key="glow" className="glow-sweep glow-pill" />}

        <span className="relative h-10 w-10 shrink-0 grid place-items-center rounded-full bg-white/8">
          {sent ? (
            <span key="check" className="pop-in text-ink">
              <IconCheck />
            </span>
          ) : s.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.image} alt="" className="h-7 w-7 rounded-full" />
          ) : (
            <span className="h-7 w-7 rounded-full bg-card" />
          )}
        </span>

        <span
          key={sent ? "sent" : "sending"}
          className={`relative flex-1 leading-tight ${sent ? "morph-in" : ""}`}
        >
          <span className="block text-[15px]">
            {sent ? "Sent" : "Sending"} {usdc(s.usdc)} USDC
          </span>
          <span className="block text-[13px] text-faint">
            To {s.seller.slice(0, 4)}…{s.seller.slice(-4)}
          </span>
        </span>

        {sent ? (
          <a
            href={`/r/${s.signature}`}
            className="relative morph-in h-10 px-4 grid place-items-center rounded-full bg-white/8 text-[14px] hover:bg-white/12"
          >
            View
          </a>
        ) : (
          <svg
            className="relative mr-2 h-5 w-5 animate-spin text-muted"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="2.5"
            />
            <path
              d="M21 12a9 9 0 0 0-9-9"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>
    </div>
  );
}
