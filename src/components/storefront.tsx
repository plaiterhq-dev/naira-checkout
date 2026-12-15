/** The buyer-facing storefront's website pieces: header, product card, how-to-pay steps and footer. */

import Link from "next/link";
import { formatMoney } from "@/lib/currencies";
import type { Product } from "@/lib/products";
import type { Merchant } from "@/lib/session";
import { storeName, storePrice, storeTagline } from "@/lib/store";
import { BuyButton } from "./buy-button";
import { CurrencyPicker, LocalPrice } from "./local-price";
import { ShareLinkButton } from "./share-link";
import { ProductImage } from "./store-manager";
import { Attribution, button, Logo } from "./ui";
import { WalletAvatar } from "./wallet-avatar";

const navLink = "rounded-md px-3 h-9 inline-flex items-center text-[15px] text-muted hover:text-ink transition-colors";

export function StoreHeader({ m }: { m: Merchant }) {
  const home = `/s/${m.handle}`;
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="mx-auto w-full max-w-[1120px] h-[70px] px-5 flex items-center justify-between gap-4">
        <Link href={home} className="press flex items-center gap-3 min-w-0 rounded-md hover:opacity-90">
          <WalletAvatar address={m.id} size={32} />
          <span className="text-[16px] truncate">{storeName(m)}</span>
        </Link>
        <nav aria-label="Store" className="hidden md:flex items-center gap-1">
          <a href={`${home}#products`} className={navLink}>
            Shop
          </a>
          <a href={`${home}#how-to-pay`} className={navLink}>
            How to pay
          </a>
          <Link href="/help" className={navLink}>
            Help
          </Link>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <CurrencyPicker compact />
          <ShareLinkButton path={home} title={storeName(m)} compact className={`${button.ghost} h-9 px-3`} />
        </div>
      </div>
    </header>
  );
}

/** One product in a grid: photo and name open its page; Buy goes straight to checkout. */
export function ProductCard({ m, p, i = 0 }: { m: Merchant; p: Product; i?: number }) {
  const total = storePrice(p, m);
  const href = `/s/${m.handle}/p/${p.id}`;
  return (
    <article style={{ "--i": i } as React.CSSProperties} className="lift shadow-none! rounded-2xl border border-line bg-side overflow-hidden flex flex-col">
      <Link href={href} className="block" tabIndex={-1} aria-hidden>
        <ProductImage id={p.id} url={p.imageUrl} alt={p.title} />
      </Link>
      <div className="p-5 flex-1 flex flex-col gap-3">
        <div className="text-left">
          <h3 className="text-[16px]">
            <Link href={href} className="hover:underline underline-offset-2">
              {p.title}
            </Link>
          </h3>
          <div className="mt-1 text-[15px]">{formatMoney(total, p.currency, total % 1 ? 2 : 0)}</div>
          <LocalPrice amount={total} currency={p.currency} className="block text-[13px] text-faint" />
        </div>
        {p.description && <p className="text-[13px] text-faint line-clamp-2">{p.description}</p>}
        <div className="mt-auto pt-2 grid grid-cols-2 gap-2">
          <Link href={href} className={button.ghost}>
            Details
          </Link>
          <BuyButton handle={m.handle!} productId={p.id} />
        </div>
      </div>
    </article>
  );
}

const STEPS = [
  { title: "Pick a product", body: "Choose what you want and tap Buy. The price is shown in the store’s currency, with your own currency underneath." },
  { title: "Choose a coin", body: "Pay with USDC, USDT or SOL. You get a Solana address and a few minutes to send the exact amount." },
  { title: "Get your receipt", body: "Once the payment is confirmed you see a receipt you can open or download. The seller is paid in naira." },
];

export function HowToPay() {
  return (
    <section id="how-to-pay" className="scroll-mt-24 space-y-6">
      <div className="space-y-2">
        <h2 className="text-[24px] md:text-[28px] leading-tight">How paying works</h2>
        <p className="text-[15px] text-muted max-w-[560px]">
          No account needed. Pay from any Solana wallet, in the app on your phone or from a browser wallet.
        </p>
      </div>
      <ol className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-2xl border border-line bg-side p-6 space-y-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-card border border-line text-[14px] text-muted">{i + 1}</span>
            <h3 className="text-[16px]">{s.title}</h3>
            <p className="text-[14px] text-faint leading-relaxed">{s.body}</p>
          </li>
        ))}
      </ol>
      <p className="text-[14px] text-faint">
        New to crypto?{" "}
        <Link href="/help" className="text-muted underline underline-offset-2 hover:text-ink">
          Read the step-by-step guide
        </Link>
      </p>
    </section>
  );
}

export function StoreFooter({ m }: { m: Merchant }) {
  const home = `/s/${m.handle}`;
  const heading = "text-[14px] text-ink";
  const item = "text-[14px] text-faint hover:text-muted";
  return (
    <footer className="border-t border-line mt-auto">
      <div className="mx-auto w-full max-w-[1120px] px-5 py-12 grid gap-10 md:grid-cols-3">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <WalletAvatar address={m.id} size={28} />
            <span className="text-[15px]">{storeName(m)}</span>
          </div>
          <p className="text-[14px] text-faint leading-relaxed max-w-[320px]">{storeTagline(m)}</p>
        </div>
        <div className="space-y-3">
          <p className={heading}>Shop</p>
          <ul className="space-y-2">
            <li>
              <a href={`${home}#products`} className={item}>
                All products
              </a>
            </li>
            <li>
              <a href={`${home}#how-to-pay`} className={item}>
                How paying works
              </a>
            </li>
            <li>
              <Link href="/help" className={item}>
                Guide to paying in crypto
              </Link>
            </li>
          </ul>
        </div>
        <div className="space-y-3">
          <p className={heading}>Payments</p>
          <p className="text-[14px] text-faint leading-relaxed max-w-[320px]">
            Paid in USDC, USDT or SOL on Solana, at our conversion partner’s rate, checked against Coingecko. Checkout handles the payment and pays the seller in naira.
          </p>
          <div className="flex items-center gap-4 pt-1">
            <Logo />
            <Attribution />
          </div>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto w-full max-w-[1120px] px-5 h-14 flex items-center justify-between gap-4 text-[13px] text-faint">
          <span>
            © {new Date().getFullYear()} {storeName(m)}
          </span>
          <span className="truncate">{m.handle && `/s/${m.handle}`}</span>
        </div>
      </div>
    </footer>
  );
}
