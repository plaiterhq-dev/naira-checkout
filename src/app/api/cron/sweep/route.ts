import { q } from "@/lib/db";
import { refreshCheckout, startPayout, toCheckout } from "@/lib/gateway";

/**
 * Safety net for missed webhooks and closed tabs. Re-checks open checkouts with a deposit that is live, or ran
 * out in the last two days (the Vercel cron in vercel.json runs it daily), and sends payouts that were waiting for a bank account the merchant has since added.
 * Run it on a schedule with Authorization: Bearer $CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const rows = await q(
    `select c.* from checkouts c where c.status = 'open' and exists
       (select 1 from deposits d where d.checkout_id = c.id
          and d.status in ('pending', 'processing', 'funds_received', 'expired') and d.expires_at > now() - interval '48 hours') limit 100`,
  );
  let paid = 0;
  for (const r of rows) {
    const { checkout } = await refreshCheckout(toCheckout(r)).catch(() => ({ checkout: null }));
    if (checkout && checkout.status !== "open") paid++;
  }
  const waiting = await q(
    `select c.* from checkouts c join payouts p on p.checkout_id = c.id join merchants m on m.id = c.merchant
     where p.status = 'awaiting_bank' and m.partner_recipient_id is not null limit 100`,
  );
  // Paid, but the payout never started (the request died between marking it paid and creating the payout).
  const missing = await q(
    `select c.* from checkouts c where c.status = 'paid' and c.amount_ngn is not null and c.paid_at < now() - interval '2 minutes'
       and not exists (select 1 from payouts p where p.checkout_id = c.id) limit 100`,
  );
  for (const r of [...waiting, ...missing]) await startPayout(toCheckout(r)).catch(() => {});
  return Response.json({ checked: rows.length, paid, payouts_started: waiting.length + missing.length });
}
