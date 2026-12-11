import { currentMerchant, normalEmail, verifySignInCode } from "@/lib/session";

/** Step 2 of sign-in: check the code and start the session. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = normalEmail(b.email);
  if (!email || typeof b.code !== "string") return Response.json({ error: "Enter your email and the code we sent." }, { status: 400 });
  const error = await verifySignInCode(email, b.code);
  if (error) return Response.json({ error }, { status: 401 });
  return Response.json({ ok: true, merchant: await currentMerchant() });
}
