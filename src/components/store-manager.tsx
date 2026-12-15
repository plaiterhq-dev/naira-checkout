"use client";

/** Store settings: name, handle, currency and markup, the product list with add, edit and remove, and the bank card. */
import { useEffect, useState } from "react";
import { CURRENCIES, formatMoney, type CurrencyCode } from "@/lib/currencies";
import { LocalPrice } from "./local-price";
import { MARKUP_MAX_PCT } from "@/lib/quote";
import { BankCard } from "./bank-card";
import { useMerchant } from "./merchant";
import { Busy, button, Card, EmptyState, field, IconStore, Skeleton, Thiing } from "./ui";
import { useFlash } from "@/lib/use-flash";
import { CopyLinkButton, ShareLinkButton } from "./share-link";

type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: CurrencyCode;
  imageUrl: string | null;
};
type Draft = { id?: string; title: string; description: string; price: string; currency: CurrencyCode; image_url: string };

const send = (url: string, method: string, body?: unknown) =>
  fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
    .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
    .catch(() => ({ ok: false, d: { error: "Network error. Try again." } }));

export function StoreManager() {
  const { merchant, setMerchant } = useMerchant();
  const [name, setName] = useState(merchant?.name ?? "");
  const [tagline, setTagline] = useState(merchant?.tagline ?? "");
  const [handle, setHandle] = useState(merchant?.handle ?? "");
  const [currency, setCurrency] = useState<CurrencyCode>(merchant?.currency ?? "NGN");
  const [markup, setMarkup] = useState(String(merchant?.markup_pct ?? 0));
  const [saveMsg, setSaveMsg] = useFlash<string>("", 2400);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<ReadonlySet<string>>(new Set());
  const [saveErr, setSaveErr] = useState("");
  const [products, setProducts] = useState<Product[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftErr, setDraftErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    let live = true;
    setTimeout(() => live && setOrigin(window.location.origin), 0);
    fetch("/api/products")
      .then((r) => r.json())
      .then((d) => live && setProducts(d.products ?? []))
      .catch(() => live && setProducts([]));
    return () => {
      live = false;
    };
  }, []);

  async function saveStore(e: React.FormEvent) {
    e.preventDefault();
    setSaveMsg("");
    setSaveErr("");
    setSaving(true);
    const { ok, d } = await send("/api/me", "PATCH", { name, tagline, handle, currency, markup_pct: Number(markup) || 0 });
    setSaving(false);
    if (!ok) setSaveErr(d.error ?? "Couldn't save.");
    else {
      setMerchant(d.merchant);
      setSaveMsg("Saved");
    }
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setDraftErr("");
    const body = { ...draft, price: Number(draft.price.replace(/,/g, "")) };
    const { ok, d } = draft.id ? await send(`/api/products/${draft.id}`, "PATCH", body) : await send("/api/products", "POST", body);
    setBusy(false);
    if (!ok) return setDraftErr(d.error ?? "Couldn't save the product.");
    setProducts((list) => {
      const rest = (list ?? []).filter((p) => p.id !== d.product.id);
      return draft.id ? (list ?? []).map((p) => (p.id === d.product.id ? d.product : p)) : [d.product, ...rest];
    });
    setDraft(null);
  }

  async function remove(id: string) {
    if (removing.has(id)) return;
    setRemoving((s) => new Set(s).add(id));
    const { ok } = await send(`/api/products/${id}`, "DELETE");
    setRemoving((s) => {
      const next = new Set(s);
      next.delete(id);
      return next;
    });
    if (ok) setProducts((list) => (list ?? []).filter((p) => p.id !== id));
  }

  return (
    <div className="reveal space-y-10">
      <StoreLinkCard handle={merchant?.handle ?? null} name={merchant?.name || merchant?.handle || "My store"} origin={origin} />

      <BankCard />

      <Card title="Your store" info="Buyers see your store name. Your store address is the link you share.">
        <form onSubmit={saveStore} className="p-6 space-y-5">
          <fieldset disabled={merchant?.demo} className="min-w-0 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-[15px] text-muted">Store name</span>
              <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Adaeze Designs" />
            </label>
            <label className="block space-y-2">
              <span className="text-[15px] text-muted">Store address</span>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-faint">/s/</span>
                <input
                  className={`${field} pl-10`}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  placeholder="adaeze-designs"
                />
              </div>
            </label>
            <label className="block space-y-2">
              <span className="text-[15px] text-muted">Default currency</span>
              <select className={field} value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
                {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
                  <option key={c} value={c}>
                    {CURRENCIES[c].name} ({c})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-2">
              <span className="text-[15px] text-muted">Markup on store sales</span>
              <div className="relative">
                <input
                  className={`${field} pr-8`}
                  inputMode="decimal"
                  value={markup}
                  onChange={(e) => setMarkup(e.target.value.replace(/[^\d.]/g, ""))}
                  aria-label={`Markup, 0 to ${MARKUP_MAX_PCT}%`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-faint">%</span>
              </div>
            </label>
          </div>
          <label className="block space-y-2">
            <span className="text-[15px] text-muted">
              Tagline <span className="text-faint">· shown at the top of your storefront</span>
            </span>
            <textarea
              className={`${field} h-20 py-3 resize-none`}
              value={tagline}
              maxLength={160}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Handmade Ankara pieces from Lagos, shipped worldwide."
            />
          </label>
          </fieldset>
          {saveErr && <p className="text-[14px] text-red flash">{saveErr}</p>}
          <div className="flex flex-wrap items-center gap-3">
            {merchant?.demo ? (
              <span className="text-[14px] text-faint">Store settings can’t be changed in the demo account.</span>
            ) : (
              <button disabled={saving} className={button.primary}>
                {saving ? <Busy>Saving…</Busy> : "Save store"}
              </button>
            )}
            {saveMsg && <span className="text-[14px] text-green flash">{saveMsg}</span>}
          </div>
        </form>
      </Card>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px]">
            Products <span className="text-faint">{products?.length ?? ""}</span>
          </h2>
          {merchant?.demo ? (
            <span className="text-[14px] text-faint text-right">Products can’t be changed in the demo account.</span>
          ) : !draft && (
            <button
              className={button.ghost}
              onClick={() => setDraft({ title: "", description: "", price: "", currency: merchant?.currency ?? "NGN", image_url: "" })}
            >
              Add a product
            </button>
          )}
        </div>

        {draft && (
          <form onSubmit={saveProduct} className="rounded-2xl border border-line bg-side p-6 space-y-5 morph-in">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block space-y-2 sm:col-span-2">
                <span className="text-[15px] text-muted">Name</span>
                <input className={field} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Brand identity pack" />
              </label>
              <label className="block space-y-2 sm:col-span-2">
                <span className="text-[15px] text-muted">Description</span>
                <textarea
                  className={`${field} h-24 py-3`}
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="Logo, colours and type, delivered in a week."
                />
              </label>
              <label className="block space-y-2">
                <span className="text-[15px] text-muted">Price</span>
                <input
                  className={field}
                  inputMode="decimal"
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value.replace(/[^\d.,]/g, "") })}
                  placeholder="150,000"
                />
              </label>
              <label className="block space-y-2">
                <span className="text-[15px] text-muted">Currency</span>
                <select className={field} value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as CurrencyCode })}>
                  {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <div className="space-y-2 sm:col-span-2">
                <span className="block text-[15px] text-muted">Photo</span>
                <PhotoPicker
                  id={draft.id ?? "new"}
                  url={draft.image_url}
                  onChange={(image_url) => setDraft((d) => (d ? { ...d, image_url } : d))}
                  onError={setDraftErr}
                  onBusy={setPreparing}
                />
              </div>
            </div>
            {draftErr && <p className="text-[14px] text-red flash">{draftErr}</p>}
            <div className="flex gap-2">
              <button disabled={busy || preparing} className={button.primary}>
                {busy ? <Busy>Saving…</Busy> : draft.id ? "Save product" : "Add product"}
              </button>
              <button type="button" className={button.ghost} onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {products === null ? (
          <div role="status" className="grid gap-4 sm:grid-cols-2">
            <span className="sr-only">Loading products…</span>
            {[0, 1].map((i) => (
              <div key={i} className="rounded-2xl border border-line bg-side overflow-hidden">
                <Skeleton className="aspect-[16/10] rounded-none" />
                <div className="p-5 space-y-3">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-10 w-36" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          !draft && (merchant?.demo ? <EmptyState thiing="openBox" title="No products in the demo store yet" /> : <EmptyState thiing="openBox" title="No products yet" hint="Add one and it appears in your store." />)
        ) : (
          <div className="reveal-list grid gap-4 sm:grid-cols-2">
            {products.map((p, i) => (
              <div
                key={p.id}
                style={{ "--i": i } as React.CSSProperties}
                className={`lift shadow-none! rounded-2xl border border-line bg-side overflow-hidden flex flex-col ${removing.has(p.id) ? "opacity-50" : ""}`}
              >
                <ProductImage id={p.id} url={p.imageUrl} />
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="text-left">
                    <div className="text-[15px]">{p.title}</div>
                    <div className="mt-1 text-[15px]">{formatMoney(p.price, p.currency, p.price % 1 ? 2 : 0)}</div>
                    <LocalPrice amount={p.price} currency={p.currency} className="block text-[13px] text-faint" />
                  </div>
                  {p.description && <p className="text-[13px] text-faint line-clamp-2">{p.description}</p>}
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    {merchant?.handle && <CopyLinkButton path={`/s/${merchant.handle}/p/${p.id}`} />}
                    {!merchant?.demo && <>
                    <button
                      className={button.ghost}
                      onClick={() =>
                        setDraft({ id: p.id, title: p.title, description: p.description, price: String(p.price), currency: p.currency, image_url: p.imageUrl ?? "" })
                      }
                    >
                      Edit
                    </button>
                    <button className={button.ghost} disabled={removing.has(p.id)} onClick={() => remove(p.id)}>
                      {removing.has(p.id) ? <Busy>Removing…</Busy> : "Remove"}
                    </button>
                    </>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** The storefront's address, ready to copy, open or share anywhere. */
function StoreLinkCard({ handle, name, origin }: { handle: string | null; name: string; origin: string }) {
  const path = handle ? `/s/${handle}` : "";
  return (
    <Card title="Your store link" icon={<IconStore />} info="Share this link on Instagram, WhatsApp, X or anywhere. It opens your storefront until you change your store address.">
      <div className="p-6 space-y-4">
        {handle ? (
          <>
            <div className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 h-11 min-w-0">
              <span className="truncate text-[15px] text-ink" title={origin + path}>
                {origin ? `${origin.replace(/^https?:\/\//, "")}${path}` : path}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <CopyLinkButton path={path} label="Copy link" className={button.primary} />
              <a href={path} target="_blank" rel="noreferrer" className={`${button.ghost} whitespace-nowrap`}>
                View store
              </a>
              <ShareLinkButton path={path} title={name} />
            </div>
          </>
        ) : (
          <p className="text-[15px] text-muted">Choose a store address below and save. Your link appears here, ready to copy and share.</p>
        )}
      </div>
    </Card>
  );
}

/** Shrinks a photo in the browser to at most 1600px on its longest side, as a JPEG data URL, before it's sent. */
async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const [max, quality] of [[1600, 0.82], [1200, 0.75], [900, 0.7]] as const) {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d")!;
      // JPEG has no transparency: put see-through parts of a PNG on white, not black.
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length < 1_300_000) return data;
    }
    throw new Error("too large");
  } finally {
    bitmap.close();
  }
}

function PhotoPicker({
  id,
  url,
  onChange,
  onError,
  onBusy,
}: {
  id: string;
  url: string;
  onChange: (url: string) => void;
  onError: (msg: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [reading, setReadingState] = useState(false);
  const setReading = (v: boolean) => {
    setReadingState(v);
    onBusy(v);
  };
  const inputId = `photo-${id}`;

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return onError("Pick a photo: a JPEG, PNG or WebP file.");
    setReading(true);
    onError("");
    try {
      onChange(await shrinkPhoto(file));
    } catch {
      onError("Couldn’t read that photo. Try a JPEG or PNG.");
    }
    setReading(false);
  }

  return (
    <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
      <div className="w-full sm:w-56 shrink-0 rounded-xl border border-line overflow-hidden">
        {reading ? <Skeleton className="aspect-[16/10] rounded-none" /> : <ProductImage id={id} url={url || null} alt="Product photo" />}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input id={inputId} type="file" accept="image/jpeg,image/png,image/webp" className="peer sr-only" onChange={pick} disabled={reading} />
        <label
          htmlFor={inputId}
          aria-disabled={reading || undefined}
          className={`${button.ghost} ${reading ? "opacity-40 cursor-not-allowed" : "cursor-pointer"} peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white/60`}
        >
          {reading ? <Busy>Preparing…</Busy> : url ? "Change photo" : "Upload photo"}
        </label>
        {url && !reading && (
          <button type="button" className={button.ghost} onClick={() => onChange("")}>
            Remove photo
          </button>
        )}
        <p className="w-full text-[13px] text-faint">JPEG, PNG or WebP. Shown wide, so landscape photos work best.</p>
      </div>
    </div>
  );
}

/** The product's image, or a shopping bag when it has none. */
export function ProductImage({ url, alt = "", eager = false }: { id?: string; url: string | null; alt?: string; eager?: boolean }) {
  return (
    <div className="aspect-[16/10] bg-card overflow-hidden">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover" />
      ) : (
        <div className="h-full w-full grid place-items-center">
          <Thiing name="shoppingBag" size={112} />
        </div>
      )}
    </div>
  );
}
