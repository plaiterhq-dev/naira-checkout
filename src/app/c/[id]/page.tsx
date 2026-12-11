import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCheckout } from "@/lib/gateway";
import { getMerchant } from "@/lib/session";
import { MerchantBack } from "@/components/merchant-back";
import { PayCheckout } from "@/components/pay-checkout";
import { WalletProviders } from "@/components/wallet-providers";
import { Attribution, Dot, Logo, TopBar } from "@/components/ui";

// Each checkout is its own row in the database, so the page renders per request.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/c/[id]">): Promise<Metadata> {
  const c = await getCheckout((await params).id);
  return { title: c ? `Pay for ${c.title}` : "Payment" };
}

export default async function CheckoutPage({ params }: PageProps<"/c/[id]">) {
  const { id } = await params;
  const c = await getCheckout(id);
  if (!c) notFound();
  const m = await getMerchant(c.merchant);

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        right={
          <>
            <MerchantBack merchant={c.merchant} />
            <Attribution />
          </>
        }
      >
        <Logo />
        <span className="hidden sm:contents">
          <Dot />
          <span className="inline-flex items-center gap-2 text-muted">
            Pay{" "}
            {m?.handle ? (
              <a href={`/s/${m.handle}`} className="text-ink hover:underline underline-offset-2">
                {m.name || m.handle}
              </a>
            ) : (
              <span className="text-ink">{m?.name || "the merchant"}</span>
            )}
          </span>
        </span>
      </TopBar>
      <main className="flex-1 w-full max-w-[764px] mx-auto px-5 pt-16 pb-24">
        <WalletProviders>
          <PayCheckout id={c.id} />
        </WalletProviders>
      </main>
    </div>
  );
}
