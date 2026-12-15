import { currentMerchant, normalEmail, signUp, signupsOpen } from "@/lib/session";

/** Creates a merchant account with an email and password, and signs it in. */
export async function POST(req: Request) {
  if (!signupsOpen())
    return Response.json({ error: "New accounts are paused while Checkout is a demo. Use the demo account instead." }, { status: 403 });
  const raw = await req.json().catch(() => null);
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const email = normalEmail(b.email);
  if (!email) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  const error = await signUp(email, typeof b.password === "string" ? b.password : "");
  if (error) return Response.json({ error }, { status: 400 });
  return Response.json({ ok: true, merchant: await currentMerchant() });
}
