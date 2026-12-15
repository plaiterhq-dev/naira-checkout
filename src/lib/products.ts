/** Store products: create, edit, archive and list them, check their fields, and serve uploaded photos. */
import "server-only";
import { createHash } from "node:crypto";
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
  imageUrl: publicImage(String(r.id), (r.image_url as string) ?? null),
  active: Boolean(r.active),
  createdAt: new Date(r.created_at as string).toISOString(),
});

/** Uploaded photos are stored in the row as a data URL and served from their own address, so lists stay small. */
const UPLOAD = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_UPLOAD_CHARS = 1_400_000; // about 1 MB once decoded

/** Lists never load photo bytes: the database swaps an uploaded photo for its md5, which becomes the ?v= in its address. */
const COLUMNS = `id, merchant, title, description, price, currency, active, created_at,
  case when image_url like 'data:%' then 'data:md5:' || md5(image_url) else image_url end as image_url`;

export const photoVersion = (stored: string) => createHash("md5").update(stored).digest("hex").slice(0, 12);

function publicImage(id: string, stored: string | null) {
  if (!stored?.startsWith("data:")) return stored;
  const v = stored.startsWith("data:md5:") ? stored.slice(9, 21) : photoVersion(stored);
  return `/api/products/${id}/image?v=${v}`;
}

/** The first bytes each allowed type must start with, so a mislabelled file can't be served as a photo. */
function looksLikePhoto(type: string, b: Buffer) {
  if (type === "jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (type === "png") return b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  return b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP";
}

/** The photo for /api/products/[id]/image, or null when the product is gone or has no uploaded photo. */
export async function productPhoto(id: string) {
  const r = await one("select image_url from products where id = $1 and active", [id]);
  const stored = typeof r?.image_url === "string" ? r.image_url : "";
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(stored);
  return m ? { type: m[1], bytes: Buffer.from(m[2], "base64"), version: photoVersion(stored) } : null;
}

/** Checks and cleans product fields from a form or API body. Returns an error message or the values. */
export function readProductInput(b: Record<string, unknown>, fallbackCurrency: CurrencyCode) {
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 80) : "";
  const description = typeof b.description === "string" ? b.description.trim().slice(0, 400) : "";
  const price = Number(b.price);
  const currency = isCurrency(b.currency) ? b.currency : fallbackCurrency;
  // undefined keeps the current photo (the form sends back the address it was given); null removes it.
  let imageUrl: string | null | undefined = null;
  const img = typeof b.image_url === "string" ? b.image_url.trim() : "";
  if (img.startsWith("/api/products/")) {
    imageUrl = undefined;
  } else if (img.startsWith("data:")) {
    if (img.length > MAX_UPLOAD_CHARS) return { error: "That photo is too large. Try a smaller one." } as const;
    const m = UPLOAD.exec(img);
    const head = m ? Buffer.from(img.slice(img.indexOf(",") + 1, img.indexOf(",") + 41), "base64") : null;
    if (!m || !head || !looksLikePhoto(m[1], head)) return { error: "Upload a JPEG, PNG or WebP photo." } as const;
    imageUrl = img;
  } else if (img) {
    try {
      const u = new URL(img);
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

type ProductInput = { title: string; description: string; price: number; currency: CurrencyCode; imageUrl: string | null | undefined };

export async function createProduct(merchant: string, p: ProductInput) {
  const id = newId("prd", 8);
  await q(
    "insert into products (id, merchant, title, description, price, currency, image_url) values ($1,$2,$3,$4,$5,$6,$7)",
    [id, merchant, p.title, p.description, p.price, p.currency, p.imageUrl ?? null],
  );
  return (await getProduct(id))!;
}

export async function updateProduct(id: string, merchant: string, p: ProductInput) {
  const keep = p.imageUrl === undefined;
  const r = await one(
    `update products set title = $3, description = $4, price = $5, currency = $6, image_url = case when $8 then image_url else $7 end
     where id = $1 and merchant = $2 and active returning ${COLUMNS}`,
    [id, merchant, p.title, p.description, p.price, p.currency, keep ? null : p.imageUrl, keep],
  );
  return r ? toProduct(r) : null;
}

/** Products are archived, not deleted, so old receipts still point at something. */
export async function archiveProduct(id: string, merchant: string) {
  const r = await one("update products set active = false where id = $1 and merchant = $2 returning id", [id, merchant]);
  return Boolean(r);
}

export async function getProduct(id: string) {
  const r = await one(`select ${COLUMNS} from products where id = $1`, [id]);
  return r ? toProduct(r) : null;
}

export async function listProducts(merchant: string) {
  return (await q(`select ${COLUMNS} from products where merchant = $1 and active order by created_at desc`, [merchant])).map(toProduct);
}
