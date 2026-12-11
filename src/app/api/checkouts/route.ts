import { createCheckout, listCheckouts, publicCheckout } from "@/lib/gateway";
import { isCurrency } from "@/lib/currencies";
import { MARKUP_MAX_PCT } from "@/lib/quote";
import { currentMerchant } from "@/lib/session";

/** A signed-in merchant creates a payment link (a checkout) from the dashboard. */
export async function POST(req: Request) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 80) : "";
  const amount = Number(b.amount);
  const currency = isCurrency(b.currency) ? b.currency : me.currency;
  const markup = b.markup_pct === undefined ? me.markup_pct : Number(b.markup_pct);
  if (!title) return Response.json({ error: "Say what the payment is for." }, { status: 400 });
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return Response.json({ error: "Enter a price above zero." }, { status: 400 });
  if (!Number.isFinite(markup) || markup < 0 || markup > MARKUP_MAX_PCT) {
    return Response.json({ error: `Markup must be between 0 and ${MARKUP_MAX_PCT}%.` }, { status: 400 });
  }
  const c = await createCheckout({
    merchant: me.id,
    title,
    amount: Math.round(amount * 100) / 100,
    currency,
    markupPct: Math.round(markup * 10) / 10,
    source: "link",
  });
  return Response.json({ checkout: publicCheckout(c), url: `${new URL(req.url).origin}/c/${c.id}` }, { status: 201 });
}

/** The signed-in merchant's links and payments, newest first. */
export async function GET() {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  return Response.json({ checkouts: (await listCheckouts(me.id)).map(publicCheckout) });
}
