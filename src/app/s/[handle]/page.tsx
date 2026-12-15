import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listProducts } from "@/lib/products";
import { loadStore, storeName, storeTagline } from "@/lib/store";
import { HowToPay, ProductCard, StoreFooter, StoreHeader } from "@/components/storefront";
import { button, EmptyState, Thiing } from "@/components/ui";

// Products and prices change, so the store renders per request.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/s/[handle]">): Promise<Metadata> {
  const m = await loadStore((await params).handle);
  if (!m) return { title: "Store" };
  return { title: storeName(m), description: storeTagline(m), openGraph: { title: storeName(m), description: storeTagline(m) } };
}

export default async function StorefrontPage({ params }: PageProps<"/s/[handle]">) {
  const m = await loadStore((await params).handle);
  if (!m) notFound();
  const products = await listProducts(m.id);
  const photos = products.filter((p) => p.imageUrl).slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col">
      <StoreHeader m={m} />

      <main className="reveal flex-1 w-full max-w-[1120px] mx-auto px-5 pt-14 md:pt-20 pb-24 space-y-20 md:space-y-28">
        {/* Hero */}
        <section className="grid gap-10 md:grid-cols-2 md:items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-side px-3 h-8 text-[13px] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-green" aria-hidden />
              Pay with USDC, USDT or SOL
            </span>
            <h1 className="text-[40px] md:text-[56px] leading-[1.05] tracking-[-0.02em]">{storeName(m)}</h1>
            <p className="text-[17px] text-muted leading-relaxed max-w-[480px]">{storeTagline(m)}</p>
            <div className="flex flex-wrap gap-3">
              <a href="#products" className={`${button.primary} h-11 px-5`}>
                Shop products
              </a>
              <a href="#how-to-pay" className={`${button.ghost} h-11 px-5`}>
                How paying works
              </a>
            </div>
            <p className="text-[14px] text-faint">
              {products.length} {products.length === 1 ? "product" : "products"} · Prices in {m.currency} · Receipt with every payment
            </p>
          </div>
          <HeroArt photos={photos.map((p) => ({ id: p.id, url: p.imageUrl!, title: p.title }))} handle={m.handle!} />
        </section>

        {/* Products */}
        <section id="products" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-2">
              <h2 className="text-[24px] md:text-[28px] leading-tight">Products</h2>
              <p className="text-[15px] text-muted">Prices are set by the seller. Your own currency shows under each price.</p>
            </div>
          </div>
          {products.length === 0 ? (
            <EmptyState thiing="shop" title="Nothing for sale yet" hint="Check back soon." />
          ) : (
            <div className="reveal-list grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p, i) => (
                <ProductCard key={p.id} m={m} p={p} i={i} />
              ))}
            </div>
          )}
        </section>

        <HowToPay />
      </main>

      <StoreFooter m={m} />
    </div>
  );
}

/** The hero picture: four product photos in an even grid, one large photo, or an illustration when there are none. */
function HeroArt({ photos, handle }: { photos: { id: string; url: string; title: string }[]; handle: string }) {
  if (photos.length === 0) {
    return (
      <div className="rounded-3xl border border-line bg-side aspect-[4/3] grid place-items-center">
        <Thiing name="shop" size={180} />
      </div>
    );
  }
  const shown = photos.length >= 4 ? photos.slice(0, 4) : photos.slice(0, 1);
  return (
    <div className={`grid gap-3 ${shown.length === 4 ? "grid-cols-2" : "grid-cols-1"}`}>
      {shown.map((p) => (
        <a
          key={p.id}
          href={`/s/${handle}/p/${p.id}`}
          className={`lift shadow-none! block overflow-hidden rounded-3xl border border-line bg-card ${shown.length === 4 ? "aspect-square" : "aspect-[4/3]"}`}
          aria-label={p.title}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.url} alt={p.title} className="h-full w-full object-cover" />
        </a>
      ))}
    </div>
  );
}
