/** Public product page in a merchant's store: photo, price, buy button and more from the same store. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatMoney } from "@/lib/currencies";
import { getProduct, listProducts } from "@/lib/products";
import { appOrigin } from "@/lib/gateway";
import { loadStore, storeName, storePrice } from "@/lib/store";
import { BuyButton } from "@/components/buy-button";
import { LocalPrice } from "@/components/local-price";
import { CopyLinkButton } from "@/components/share-link";
import { ProductImage } from "@/components/store-manager";
import { ProductCard, StoreFooter, StoreHeader } from "@/components/storefront";
import { button, IconCheck } from "@/components/ui";

export const instant = false;

async function load(handle: string, id: string) {
  const m = await loadStore(handle);
  if (!m) return null;
  const p = await getProduct(id);
  if (!p || !p.active || p.merchant !== m.id) return null;
  return { m, p };
}

export async function generateMetadata({ params }: PageProps<"/s/[handle]/p/[id]">): Promise<Metadata> {
  const { handle, id } = await params;
  const found = await load(handle, id);
  if (!found) return { title: "Product" };
  const { m, p } = found;
  const price = storePrice(p, m);
  const description = p.description || `${p.title} from ${storeName(m)}, ${formatMoney(price, p.currency, price % 1 ? 2 : 0)}. Pay with USDC, USDT or SOL.`;
  const image = p.imageUrl ? [{ url: new URL(p.imageUrl, appOrigin()).toString() }] : undefined;
  return { title: `${p.title} · ${storeName(m)}`, description, openGraph: { title: p.title, description, images: image } };
}

const NOTES = [
  "Pay with USDC, USDT or SOL from any Solana wallet",
  "Converted at our partner’s rate, checked against Coingecko’s market rate",
  "A receipt to open or download once it’s paid",
];

export default async function ProductPage({ params }: PageProps<"/s/[handle]/p/[id]">) {
  const { handle, id } = await params;
  const found = await load(handle, id);
  if (!found) notFound();
  const { m, p } = found;
  const total = storePrice(p, m);
  const more = (await listProducts(m.id)).filter((x) => x.id !== p.id).slice(0, 3);
  const home = `/s/${m.handle}`;

  return (
    <div className="min-h-screen flex flex-col">
      <StoreHeader m={m} />

      <main className="reveal flex-1 w-full max-w-[1120px] mx-auto px-5 pt-8 md:pt-12 pb-24 space-y-20">
        <div className="space-y-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[14px] text-faint min-w-0">
            <Link href={home} className="hover:text-muted shrink-0">
              {storeName(m)}
            </Link>
            <span aria-hidden>/</span>
            <Link href={`${home}#products`} className="hover:text-muted shrink-0">
              Products
            </Link>
            <span aria-hidden>/</span>
            <span className="text-muted truncate">{p.title}</span>
          </nav>

          <section className="grid gap-10 md:grid-cols-2 md:items-start">
            <div className="rounded-3xl border border-line overflow-hidden">
              <ProductImage id={p.id} url={p.imageUrl} alt={p.title} eager />
            </div>

            <div className="space-y-6">
              <div className="space-y-3">
                <h1 className="text-[32px] md:text-[40px] leading-[1.1] tracking-[-0.01em]">{p.title}</h1>
                <div>
                  <div className="text-[24px]">{formatMoney(total, p.currency, total % 1 ? 2 : 0)}</div>
                  <LocalPrice amount={total} currency={p.currency} className="block text-[14px] text-faint" />
                </div>
              </div>

              {p.description && <p className="text-[16px] text-muted leading-relaxed whitespace-pre-line">{p.description}</p>}

              <div className="space-y-3 max-w-[420px]">
                <BuyButton handle={m.handle!} productId={p.id} label="Buy now" />
                <CopyLinkButton path={`${home}/p/${p.id}`} label="Copy product link" className={`${button.ghost} w-full`} />
              </div>

              <ul className="space-y-2.5 border-t border-line pt-6">
                {NOTES.map((n) => (
                  <li key={n} className="flex items-start gap-2.5 text-[14px] text-muted">
                    <span className="text-green shrink-0 mt-px">
                      <IconCheck />
                    </span>
                    {n}
                  </li>
                ))}
              </ul>

              <p className="text-[14px] text-faint">
                Sold by{" "}
                <Link href={home} className="text-muted underline underline-offset-2 hover:text-ink">
                  {storeName(m)}
                </Link>
                . New to crypto?{" "}
                <Link href="/help" className="text-muted underline underline-offset-2 hover:text-ink">
                  Read the guide
                </Link>
              </p>
            </div>
          </section>
        </div>

        {more.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[24px] leading-tight">More from {storeName(m)}</h2>
              <Link href={`${home}#products`} className="text-[15px] text-muted hover:text-ink shrink-0">
                See all
              </Link>
            </div>
            <div className="reveal-list grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((x, i) => (
                <ProductCard key={x.id} m={m} p={x} i={i} />
              ))}
            </div>
          </section>
        )}
      </main>

      <StoreFooter m={m} />
    </div>
  );
}
