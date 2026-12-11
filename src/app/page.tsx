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
      <main className="w-full max-w-[764px] mx-auto px-5 pt-16 pb-24">
        <SignedIn note="Sign in to make payment links. Customers pay in crypto; you get naira in your bank.">
          <CreateLinkForm />
        </SignedIn>
      </main>
    </SellerShell>
  );
}
