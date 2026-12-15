import { createBankRecipient, resolveBankAccount } from "@/lib/partner";
import { q } from "@/lib/db";
import { startPayout, toCheckout } from "@/lib/gateway";
import { currentMerchant, getMerchant } from "@/lib/session";

/**
 * Saves the merchant's bank account as a partner payout recipient, after checking the name on it.
 * Any payments that were waiting for a bank account are paid out straight away.
 */
export async function POST(req: Request) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "The bank account can't be changed in the demo account." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const bankCode = String(b.bank_code ?? "");
  const bankName = String(b.bank_name ?? "").slice(0, 80);
  const acct = String(b.account_number ?? "").replace(/\D/g, "");
  if (!bankCode || acct.length !== 10) return Response.json({ error: "Pick your bank and enter your 10-digit account number." }, { status: 400 });
  try {
    const resolved = await resolveBankAccount(bankCode, acct);
    const r = await createBankRecipient({
      bankCode,
      bankName: resolved.bank_name || bankName,
      accountNumber: acct,
      accountName: resolved.account_name,
      email: me.email,
    });
    await q(
      `update merchants set partner_recipient_id = $2, bank_code = $3, bank_name = $4, bank_account_name = $5, bank_account_last4 = $6 where id = $1`,
      [me.id, r.id, bankCode, resolved.bank_name || bankName, resolved.account_name, acct.slice(-4)],
    );
  } catch (e) {
    return Response.json({ error: `Couldn't save the account: ${(e as Error).message}` }, { status: 400 });
  }
  // Pay out anything that was waiting for this account.
  const waiting = await q(
    "select c.* from checkouts c join payouts p on p.checkout_id = c.id where c.merchant = $1 and p.status = 'awaiting_bank'",
    [me.id],
  );
  for (const row of waiting) await startPayout(toCheckout(row)).catch(() => {});
  return Response.json({ merchant: await getMerchant(me.id), paid_out: waiting.length });
}
