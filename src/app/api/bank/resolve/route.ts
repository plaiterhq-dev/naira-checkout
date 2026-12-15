import { resolveBankAccount } from "@/lib/partner";
import { currentMerchant } from "@/lib/session";

/** Looks up the name on an account so the merchant can confirm it before saving. */
export async function POST(req: Request) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "The bank account can't be changed in the demo account." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const bank = String(b.bank_code ?? "");
  const acct = String(b.account_number ?? "").replace(/\D/g, "");
  if (!bank || acct.length !== 10) return Response.json({ error: "Pick your bank and enter your 10-digit account number." }, { status: 400 });
  try {
    const r = await resolveBankAccount(bank, acct);
    return Response.json({ account_name: r.account_name, bank_name: r.bank_name ?? null });
  } catch (e) {
    return Response.json({ error: `We couldn't find that account: ${(e as Error).message}` }, { status: 400 });
  }
}
