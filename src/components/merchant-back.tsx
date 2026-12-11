"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/** "Back to your links", shown only when the signed-in merchant owns this checkout. Buyers never see it. */
export function MerchantBack({ merchant }: { merchant: string }) {
  const [mine, setMine] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => live && setMine(d.merchant?.id === merchant))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [merchant]);
  if (!mine) return null;
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-line text-[14px] text-muted hover:text-ink hover:bg-side"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      Back<span className="hidden sm:inline">&nbsp;to your links</span>
    </Link>
  );
}
