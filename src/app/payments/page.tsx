/** Payments page: the signed-in merchant's paid checkouts from links, store and API. */
import type { Metadata } from "next";
import { PaymentsView } from "@/components/payments-view";
import { SellerShell, SignedIn } from "@/components/seller-shell";
import { Dot, TopBar } from "@/components/ui";

export const metadata: Metadata = { title: "Payments" };

export default function PaymentsPage() {
  return (
    <SellerShell active="payments">
      <TopBar>
        <span>Payments</span>
        <Dot />
        <span className="text-muted">Confirmed on Solana, valued with Coingecko</span>
      </TopBar>
      <main className="w-full max-w-[964px] mx-auto px-5 pt-12 pb-24">
        <SignedIn note="Sign in to see the payments your links, store and API have taken.">
          <PaymentsView />
        </SignedIn>
      </main>
    </SellerShell>
  );
}
