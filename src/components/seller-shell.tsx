"use client";

import Link from "next/link";
import { useRecentLinks } from "@/lib/recent-links";
import { Attribution, IconLink, IconPlus, IconReceipt, Logo } from "./ui";

const k = (v: number) =>
  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}m` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v);

/** Sidebar layout from the design reference, for the seller's side of the app. */
export function SellerShell({ children, active = "new" }: { children: React.ReactNode; active?: "new" | "payments" }) {
  const links = useRecentLinks();

  return (
    <div className="min-h-screen md:flex">
      <aside className="md:w-[291px] md:shrink-0 md:h-screen md:sticky md:top-0 bg-side border-b md:border-b-0 md:border-r border-line flex flex-col">
        <div className="h-[70px] px-6 flex items-center gap-3 text-[15px]">
          <Logo />
        </div>

        <nav className="px-4 space-y-1 pb-4 border-b border-line mx-0">
          <Link
            href="/"
            className={`flex items-center gap-3 h-10 px-3 rounded-xl text-[15px] ${active === "new" ? "bg-card" : "hover:bg-card"}`}
          >
            <span className="text-muted">
              <IconPlus />
            </span>
            New link
          </Link>
          <Link
            href="/payments"
            className={`flex items-center gap-3 h-10 px-3 rounded-xl text-[15px] ${active === "payments" ? "bg-card" : "hover:bg-card"}`}
          >
            <span className="text-muted">
              <IconReceipt />
            </span>
            Payments
          </Link>
        </nav>

        <div className="hidden md:flex flex-1 min-h-0 flex-col">
          <div className="px-6 pt-5 pb-3 text-[15px]">
            <span>Your links</span> <span className="text-faint">{links.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            {links.length === 0 ? (
              <p className="px-3 text-[13px] text-faint">Links you create appear here, on this device only.</p>
            ) : (
              links.map((l) => (
                <a
                  key={l.url}
                  href={l.url}
                  className="flex items-center gap-3 h-10 px-3 rounded-xl text-[15px] hover:bg-card"
                >
                  <span className="text-faint">
                    <IconLink />
                  </span>
                  <span className="flex-1 truncate">{l.title}</span>
                  <span className="text-faint">₦{k(l.priceNgn)}</span>
                </a>
              ))
            )}
          </div>
          <div className="px-6 h-[70px] border-t border-line flex items-center">
            <Attribution />
          </div>
        </div>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">{children}</div>
    </div>
  );
}
