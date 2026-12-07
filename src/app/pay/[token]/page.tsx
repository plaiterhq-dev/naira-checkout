import { notFound } from "next/navigation";
import { decodeLink } from "@/lib/link";
import { Checkout } from "@/components/checkout";
import { WalletProviders } from "@/components/wallet-providers";
import { WalletChip } from "@/components/wallet-avatar";
import { SellerBack } from "@/components/seller-back";
import { Attribution, Dot, Logo, TopBar } from "@/components/ui";

// The page depends on the signed token in the URL, so it renders per request.
export const instant = false;

export default async function PayPage({ params }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const terms = decodeLink(token);
  if (!terms) notFound();

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar
        right={
          <>
            <SellerBack token={token} seller={terms.seller} />
            <Attribution />
          </>
        }
      >
        <Logo />
        <span className="hidden sm:contents">
          <Dot />
          <span className="inline-flex items-center gap-2 text-muted">
            Pay <WalletChip address={terms.seller} />
          </span>
        </span>
      </TopBar>
      <main className="flex-1 w-full max-w-[764px] mx-auto px-5 pt-16 pb-24">
        <WalletProviders>
          <Checkout token={token} title={terms.title} priceNgn={terms.priceNgn} seller={terms.seller} />
        </WalletProviders>
      </main>
    </div>
  );
}
