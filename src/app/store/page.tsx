/** Store page: the signed-in merchant sets up their storefront, products and bank account. */
import { SellerShell, SignedIn } from "@/components/seller-shell";
import { StoreManager } from "@/components/store-manager";
import { Dot, TopBar } from "@/components/ui";

export default function StorePage() {
  return (
    <SellerShell active="store">
      <TopBar>
        <span>Store</span>
        <Dot />
        <span className="text-muted">A page of your products, paid in crypto</span>
      </TopBar>
      <main className="w-full max-w-[764px] mx-auto px-5 pt-16 pb-24">
        <SignedIn note="Sign in to set up your store and bank account." bankBanner={false}>
          <StoreManager />
        </SignedIn>
      </main>
    </SellerShell>
  );
}
