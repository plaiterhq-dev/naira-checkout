import "server-only";
import { isCurrency, type CurrencyCode } from "./currencies";
import { newId, one, q } from "./db";

export type Product = {
  id: string;
  merchant: string;
  title: string;
  description: string;
  price: number;
  currency: CurrencyCode;
  imageUrl: string | null;
  active: boolean;
  createdAt: string;
};

const toProduct = (r: Record<string, unknown>): Product => ({
  id: String(r.id),
  merchant: String(r.merchant),
  title: String(r.title),
  description: String(r.description ?? ""),
  price: Number(r.price),
  currency: isCurrency(r.currency) ? r.currency : "NGN",
  imageUrl: (r.image_url as string) ?? null,
  active: Boolean(r.active),
  createdAt: new Date(r.created_at as string).toISOString(),
});

/** Checks and cleans product fields from a form or API body. Returns an error message or the values. */
export function readProductInput(b: Record<string, unknown>, fallbackCurrency: CurrencyCode) {
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 80) : "";
  const description = typeof b.description === "string" ? b.description.trim().slice(0, 400) : "";
  const price = Number(b.price);
  const currency = isCurrency(b.currency) ? b.currency : fallbackCurrency;
  let imageUrl: string | null = null;
  if (typeof b.image_url === "string" && b.image_url.trim()) {
    try {
      const u = new URL(b.image_url.trim());
      if (u.protocol !== "https:") return { error: "Image links must start with https://" } as const;
      imageUrl = u.toString();
    } catch {
      return { error: "That image link isn't a valid web address." } as const;
    }
  }
  if (!title) return { error: "Give the product a name." } as const;
  if (!Number.isFinite(price) || price <= 0 || price > 1e9) return { error: "Enter a price above zero." } as const;
  return { title, description, price: Math.round(price * 100) / 100, currency, imageUrl } as const;
}

export async function createProduct(merchant: string, p: { title: string; description: string; price: number; currency: CurrencyCode; imageUrl: string | null }) {
  const id = newId("prd", 8);
  await q(
    "insert into products (id, merchant, title, description, price, currency, image_url) values ($1,$2,$3,$4,$5,$6,$7)",
    [id, merchant, p.title, p.description, p.price, p.currency, p.imageUrl],
  );
  return (await getProduct(id))!;
}

export async function updateProduct(id: string, merchant: string, p: { title: string; description: string; price: number; currency: CurrencyCode; imageUrl: string | null }) {
  const r = await one(
    `update products set title = $3, description = $4, price = $5, currency = $6, image_url = $7
     where id = $1 and merchant = $2 and active returning *`,
    [id, merchant, p.title, p.description, p.price, p.currency, p.imageUrl],
  );
  return r ? toProduct(r) : null;
}

/** Products are archived, not deleted, so old receipts still point at something. */
export async function archiveProduct(id: string, merchant: string) {
  const r = await one("update products set active = false where id = $1 and merchant = $2 returning id", [id, merchant]);
  return Boolean(r);
}

export async function getProduct(id: string) {
  const r = await one("select * from products where id = $1", [id]);
  return r ? toProduct(r) : null;
}

export async function listProducts(merchant: string) {
  return (await q("select * from products where merchant = $1 and active order by created_at desc", [merchant])).map(toProduct);
}
