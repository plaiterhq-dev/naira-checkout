import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { formatMoney } from "@/lib/currencies";
import { CurrencyPicker, LocalPrice } from "@/components/local-price";
import { listProducts } from "@/lib/products";
import { toMerchant } from "@/lib/session";
import { BuyButton } from "@/components/buy-button";
import { ProductImage } from "@/components/store-manager";
import { Attribution, Dot, EmptyState, Logo, TopBar } from "@/components/ui";
import { WalletAvatar } from "@/components/wallet-avatar";

// Products and prices change, so the store renders per request.
export const instant = false;

async function load(handle: string) {
  const row = await one("select * from merchants where handle = $1", [handle.toLowerCase()]);
  return row ? toMerchant(row) : null;
}

export async function generateMetadata({ params }: PageProps<"/s/[handle]">): Promise<Metadata> {
  const m = await load((await params).handle);
  return { title: m ? m.name || m.handle || "Store" : "Store" };
}

export default async function StorefrontPage({ params }: PageProps<"/s/[handle]">) {
  const { handle } = await params;
  const m = await load(handle);
  if (!m || !m.handle) notFound();
  const products = await listProducts(m.id);

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar right={<Attribution />}>
        <Logo />
        <span className="hidden sm:contents">
          <Dot />
          <span className="text-muted">Pay with USDC, USDT or SOL</span>
        </span>
      </TopBar>
      <main className="reveal flex-1 w-full max-w-[1000px] mx-auto px-5 pt-16 pb-24 space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <WalletAvatar address={m.id} size={48} />
            <div>
              <h1 className="text-[24px] leading-tight">{m.name || m.handle}</h1>
              <p className="text-[15px] text-faint">Prices in {m.currency}, paid in crypto at Coingecko’s live rate</p>
            </div>
          </div>
          <CurrencyPicker />
        </div>
        {products.length === 0 ? (
          <EmptyState thiing="shop" title="Nothing for sale yet" hint="Check back soon." />
        ) : (
          <div className="reveal-list grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p, i) => {
              const total = p.price * (1 + m.markup_pct / 100);
              return (
                <div key={p.id} style={{ "--i": i } as React.CSSProperties} className="lift rounded-2xl border border-line bg-side overflow-hidden flex flex-col">
                  <ProductImage id={p.id} url={p.imageUrl} />
                  <div className="p-5 flex-1 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-[15px]">{p.title}</div>
                      <div className="text-right">
                        <div className="text-[15px] whitespace-nowrap">{formatMoney(total, p.currency, total % 1 ? 2 : 0)}</div>
                        <LocalPrice amount={total} currency={p.currency} className="block text-[13px] text-faint whitespace-nowrap" />
                      </div>
                    </div>
                    {p.description && <p className="text-[13px] text-faint">{p.description}</p>}
                    <div className="mt-auto pt-2">
                      <BuyButton handle={m.handle!} productId={p.id} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
