import { CreateLinkForm } from "@/components/create-link-form";
import { SellerShell } from "@/components/seller-shell";
import { Dot, TopBar } from "@/components/ui";

export default function Home() {
  return (
    <SellerShell>
      <TopBar>
        <span>New link</span>
        <Dot />
        <span className="text-muted">Price in naira, get paid in USDC</span>
      </TopBar>
      <main className="w-full max-w-[764px] mx-auto px-5 pt-16 pb-24">
        <CreateLinkForm />
      </main>
    </SellerShell>
  );
}
