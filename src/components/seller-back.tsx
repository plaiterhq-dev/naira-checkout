"use client";

import Link from "next/link";
import { useRecentLinks, useSeller } from "@/lib/recent-links";

/**
 * "Back to your links", shown only to the seller who made this link (this device made it, or
 * its wallet is the one this device sells with). Buyers never see the seller tools.
 */
export function SellerBack({ token, seller }: { token: string; seller: string }) {
  const links = useRecentLinks();
  const mine = useSeller();
  const isSeller = mine === seller || links.some((l) => l.url.endsWith(`/pay/${token}`));
  if (!isSeller) return null;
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
