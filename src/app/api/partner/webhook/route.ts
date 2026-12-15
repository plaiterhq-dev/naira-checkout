import { getTransfer, verifyPartnerSignature } from "@/lib/partner";
import { one } from "@/lib/db";
import { getCheckout, markPayoutFailed, markSettled, refreshCheckout } from "@/lib/gateway";

/**
 * The partner tells us when a buyer's deposit moves and when a bank payout lands. Register this URL in the partner's
 * dashboard and put its secret in PARTNER_WEBHOOK_SECRET. We re-read the state from the partner rather than
 * trusting the body, so a replayed or edited event can't mark anything paid.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyPartnerSignature(raw, req.headers.get("x-bu-signature"))) return Response.json({ error: "Bad signature" }, { status: 401 });
  let body: { event?: string; type?: string; data?: { id?: string } };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Bad body" }, { status: 400 });
  }
  const id = body.data?.id;
  if (!id) return Response.json({ ok: true });

  // A buyer's deposit: bring its checkout up to date.
  const d = await one<{ checkout_id: string }>("select checkout_id from deposits where partner_ref = $1", [id]);
  if (d) {
    const c = await getCheckout(d.checkout_id);
    if (c) await refreshCheckout(c);
    return Response.json({ ok: true });
  }

  // A payout to a merchant's bank. A payout whose creation timed out has no transfer id yet: match it by
  // the reference we gave the partner (the payout id) and record the transfer id.
  const t = await getTransfer(id).catch(() => null);
  let p = await one<{ id: string }>("select id from payouts where partner_transfer_id = $1", [id]);
  if (!p && t?.reference) {
    p = await one<{ id: string }>(
      "update payouts set partner_transfer_id = $2, status = 'processing', updated_at = now() where id = $1 and partner_transfer_id is null returning id",
      [t.reference, id],
    );
  }
  if (p && t) {
    if (t.status === "funds_delivered" || t.status === "completed") await markSettled(id);
    else if (t.status === "failed" || t.status === "cancelled") await markPayoutFailed(id, t.status);
  }
  return Response.json({ ok: true });
}
