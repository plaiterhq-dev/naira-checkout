import { normalEmail, sendSignInCode } from "@/lib/session";

/** Step 1 of sign-in: email a 6-digit code. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = normalEmail(b.email);
  if (!email) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  const error = await sendSignInCode(email);
  return error ? Response.json({ error }, { status: 429 }) : Response.json({ ok: true });
}
