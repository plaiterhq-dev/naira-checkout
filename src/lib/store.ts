import "server-only";
import { cache } from "react";
import { one } from "./db";
import { toMerchant, type Merchant } from "./session";
import type { Product } from "./products";

/** A storefront's seller by its address, or null. Cached per request so metadata and page share one query. */
export const loadStore = cache(async (handle: string): Promise<Merchant | null> => {
  const row = await one("select * from merchants where handle = $1", [handle.toLowerCase()]);
  const m = row ? toMerchant(row) : null;
  return m?.handle ? m : null;
});

/** What a buyer pays for a product: its price plus the store's markup, to the cent. */
export const storePrice = (p: Product, m: Merchant) => Math.round(p.price * (1 + m.markup_pct / 100) * 100) / 100;

export const storeName = (m: Merchant) => m.name || m.handle || "Store";

/** The hero line: the seller's own, or a plain default. */
export const storeTagline = (m: Merchant) =>
  m.tagline || `Shop ${storeName(m)} from anywhere. Prices are in ${m.currency}, and you pay in USDC, USDT or SOL.`;
