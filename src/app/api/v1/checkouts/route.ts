import { apiError, apiMerchant } from "@/lib/apikeys";
import { isCurrency } from "@/lib/currencies";
import { apiCheckout, createCheckout, toCheckout } from "@/lib/gateway";
import { q } from "@/lib/db";
import { MARKUP_MAX_PCT } from "@/lib/quote";

const isLocal = (u: URL) => process.env.NODE_ENV === "development" && u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname);

/**
 * Create a checkout from your own server.
 * POST /api/v1/checkouts  { amount, currency, title, client_reference?, success_url?, metadata?, markup_pct? }
 */
export async function POST(req: Request) {
  const me = await apiMerchant(req);
  if (me instanceof Response) return me;
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return apiError(400, "invalid_json", "Send a JSON body.");

  const amount = Number(b.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return apiError(400, "invalid_amount", "amount must be a number above 0.");
  const currency = b.currency === undefined ? me.currency : b.currency;
  if (!isCurrency(currency)) return apiError(400, "invalid_currency", "currency must be one of NGN, USD, GBP, EUR, ZAR.");
  const title = typeof b.title === "string" ? b.title.trim().slice(0, 80) : "";
  if (!title) return apiError(400, "invalid_title", "title is required: what the buyer is paying for.");
  const markup = b.markup_pct === undefined ? me.markup_pct : Number(b.markup_pct);
  if (!Number.isFinite(markup) || markup < 0 || markup > MARKUP_MAX_PCT) {
    return apiError(400, "invalid_markup", `markup_pct must be between 0 and ${MARKUP_MAX_PCT}.`);
  }
  const ref = b.client_reference;
  if (ref !== undefined && (typeof ref !== "string" || ref.length > 120)) {
    return apiError(400, "invalid_client_reference", "client_reference must be a string of up to 120 characters.");
  }
  let successUrl: string | null = null;
  if (b.success_url !== undefined) {
    try {
      const u = new URL(String(b.success_url));
      if (u.protocol !== "https:" && !isLocal(u)) throw new Error();
      successUrl = u.toString();
    } catch {
      return apiError(400, "invalid_success_url", "success_url must be an https address.");
    }
  }
  const metadata = b.metadata;
  if (metadata !== undefined && (typeof metadata !== "object" || metadata === null || Array.isArray(metadata) || JSON.stringify(metadata).length > 2000)) {
    return apiError(400, "invalid_metadata", "metadata must be a JSON object under 2,000 characters.");
  }

  const c = await createCheckout({
    merchant: me.id,
    title,
    amount: Math.round(amount * 100) / 100,
    currency,
    markupPct: Math.round(markup * 10) / 10,
    source: "api",
    clientReference: (ref as string | undefined) ?? null,
    successUrl,
    metadata: (metadata as Record<string, unknown> | undefined) ?? null,
  });
  return Response.json(apiCheckout(c), { status: 201 });
}

/** List your checkouts, newest first. ?status=open|paid|settled  ?limit=1..100  ?client_reference=… */
export async function GET(req: Request) {
  const me = await apiMerchant(req);
  if (me instanceof Response) return me;
  const sp = new URL(req.url).searchParams;
  const limit = Math.min(100, Math.max(1, Number(sp.get("limit")) || 20));
  const where = ["merchant = $1"];
  const params: unknown[] = [me.id];
  const status = sp.get("status");
  if (status) {
    params.push(status);
    where.push(`status = $${params.length}`);
  }
  const ref = sp.get("client_reference");
  if (ref) {
    params.push(ref);
    where.push(`client_reference = $${params.length}`);
  }
  params.push(limit);
  const rows = await q(`select * from checkouts where ${where.join(" and ")} order by created_at desc limit $${params.length}`, params);
  return Response.json({ object: "list", data: rows.map((r) => apiCheckout(toCheckout(r))) });
}
