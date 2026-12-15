import { getPriceHistory } from "@/lib/coingecko";
import { q } from "@/lib/db";
import { toCheckout } from "@/lib/gateway";
import { currentMerchant } from "@/lib/session";

/**
 * The signed-in merchant's paid checkouts with their payouts, and Coingecko's 90-day naira price of USDC,
 * so each payment's conversion rate can be seen against the market.
 */
export async function GET() {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  const rows = await q(
    `select c.*, p.status as payout_status from checkouts c left join payouts p on p.checkout_id = c.id
     where c.merchant = $1 and c.status in ('paid', 'settled') order by c.paid_at desc limit 200`,
    [me.id],
  );
  const payments = rows.map((r) => {
    const c = toCheckout(r);
    return {
      id: c.id,
      title: c.title,
      currency: c.currency,
      total: Math.round(c.amount * (1 + c.markupPct / 100) * 100) / 100,
      asset: c.asset,
      paid: c.paidAmount ?? 0,
      naira: c.amountNgn ?? 0,
      rate: c.rateNgn ?? 0,
      market_rate: c.marketRateNgn ?? 0,
      signature: c.signature,
      paid_at: c.paidAt,
      source: c.source,
      status: c.status,
      payout: (r.payout_status as string) ?? null,
    };
  });
  const history = await getPriceHistory("USDC", "NGN", 90).catch(() => []);
  return Response.json({ payments, history, bank: Boolean(me.partner_recipient_id) });
}
