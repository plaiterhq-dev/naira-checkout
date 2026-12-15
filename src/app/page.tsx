/** Home page for sellers: a signed-in merchant makes a payment link here. */
import { CreateLinkForm } from "@/components/create-link-form";
import { SellerShell, SignedIn } from "@/components/seller-shell";
import { Dot, TopBar } from "@/components/ui";

export default function Home() {
  return (
    <SellerShell>
      <TopBar>
        <span>New link</span>
        <Dot />
        <span className="text-muted">Price in your currency, get paid in crypto</span>
      </TopBar>
      <main className="w-full max-w-[964px] mx-auto px-5 pt-16 pb-24">
        <SignedIn note="Sign in to make payment links. Customers pay in crypto; you get naira in your bank.">
          <CreateLinkForm />
        </SignedIn>
      </main>
    </SellerShell>
  );
}
