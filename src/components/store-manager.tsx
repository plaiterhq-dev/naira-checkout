"use client";

import { useEffect, useState } from "react";
import { CURRENCIES, formatMoney, type CurrencyCode } from "@/lib/currencies";
import { MARKUP_MAX_PCT } from "@/lib/quote";
import { BankCard } from "./bank-card";
import { useMerchant } from "./merchant";
import { Busy, button, Card, field, Skeleton } from "./ui";
import { useFlash } from "@/lib/use-flash";
import { WalletAvatar } from "./wallet-avatar";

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
    const { ok, d } = await send("/api/me", "PATCH", { name, handle, currency, markup_pct: Number(markup) || 0 });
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

  const storeUrl = merchant?.handle && origin ? `${origin}/s/${merchant.handle}` : "";

  return (
    <div className="reveal space-y-10">
      <BankCard />

      <Card title="Your store" info="Buyers see your store name. Your store address is the link you share.">
        <form onSubmit={saveStore} className="p-6 space-y-5">
          <fieldset disabled={merchant?.demo} className="contents">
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
            {storeUrl && (
              <a href={storeUrl} target="_blank" rel="noreferrer" className="text-[14px] text-muted underline underline-offset-2 hover:text-ink">
                Open your store
              </a>
            )}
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
              <label className="block space-y-2 sm:col-span-2">
                <span className="text-[15px] text-muted">Image link (optional)</span>
                <input className={field} value={draft.image_url} onChange={(e) => setDraft({ ...draft, image_url: e.target.value })} placeholder="https://…" />
              </label>
            </div>
            {draftErr && <p className="text-[14px] text-red flash">{draftErr}</p>}
            <div className="flex gap-2">
              <button disabled={busy} className={button.primary}>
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
          !draft && <p className="text-[15px] text-faint">{merchant?.demo ? "No products in the demo store yet." : "No products yet. Add one and it appears in your store."}</p>
        ) : (
          <div className="reveal-list grid gap-4 sm:grid-cols-2">
            {products.map((p, i) => (
              <div
                key={p.id}
                style={{ "--i": i } as React.CSSProperties}
                className={`lift rounded-2xl border border-line bg-side overflow-hidden flex flex-col ${removing.has(p.id) ? "opacity-50" : ""}`}
              >
                <ProductImage id={p.id} url={p.imageUrl} />
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-[15px]">{p.title}</div>
                    <div className="text-[15px] whitespace-nowrap">{formatMoney(p.price, p.currency, p.price % 1 ? 2 : 0)}</div>
                  </div>
                  {p.description && <p className="text-[13px] text-faint line-clamp-2">{p.description}</p>}
                  {!merchant?.demo && <div className="mt-auto flex gap-2 pt-1">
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
                  </div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** The product's image, or its own mosaic tile when it has none. */
export function ProductImage({ id, url }: { id: string; url: string | null }) {
  return (
    <div className="aspect-[16/10] bg-card overflow-hidden">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <WalletAvatar address={id} cover />
      )}
    </div>
  );
}
