import { q } from "@/lib/db";
import { isCurrency } from "@/lib/currencies";
import { MARKUP_MAX_PCT } from "@/lib/quote";
import { currentMerchant, getMerchant } from "@/lib/session";

/** The signed-in merchant (or null). */
export async function GET() {
  return Response.json({ merchant: await currentMerchant() });
}

const HANDLE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;

/** Update store name, tagline, handle, default currency and default markup. */
export async function PATCH(req: Request) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "Store settings can't be changed in the demo account." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const name = typeof b.name === "string" ? b.name.trim().slice(0, 60) : me.name;
  const tagline = typeof b.tagline === "string" ? b.tagline.trim().replace(/\s+/g, " ").slice(0, 160) : me.tagline;
  const handle = typeof b.handle === "string" ? b.handle.trim().toLowerCase() : me.handle;
  if (handle && !HANDLE.test(handle)) {
    return Response.json({ error: "Store address: 3 to 32 letters, numbers or dashes." }, { status: 400 });
  }
  const currency = isCurrency(b.currency) ? b.currency : me.currency;
  const markup = typeof b.markup_pct === "number" ? Math.min(MARKUP_MAX_PCT, Math.max(0, Math.round(b.markup_pct * 10) / 10)) : me.markup_pct;

  if (handle && handle !== me.handle) {
    const taken = await q("select 1 from merchants where handle = $1 and id <> $2", [handle, me.id]);
    if (taken.length) return Response.json({ error: "That store address is taken." }, { status: 409 });
  }
  await q(
    "update merchants set name = $2, handle = $3, currency = $4, markup_pct = $5, tagline = $6 where id = $1",
    [me.id, name || null, handle || null, currency, markup, tagline || null],
  );
  return Response.json({ merchant: await getMerchant(me.id) });
}
