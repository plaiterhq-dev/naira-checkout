import type { Metadata } from "next";
import { PaymentsView } from "@/components/payments-view";
import { SellerShell } from "@/components/seller-shell";
import { Dot, TopBar } from "@/components/ui";

// Reads the seller from the URL, so it renders per request.
export const instant = false;

export const metadata: Metadata = { title: "Payments · Naira checkout" };

export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  const sp = await searchParams;
  const seller = typeof sp.seller === "string" ? sp.seller.trim() : "";
  return (
    <SellerShell active="payments">
      <TopBar>
        <span>Payments</span>
        <Dot />
        <span className="text-muted">Read from Solana, valued in naira</span>
      </TopBar>
      <main className="w-full max-w-[964px] mx-auto px-5 pt-12 pb-24">
        <PaymentsView seller={seller} />
      </main>
    </SellerShell>
  );
}
