import { currentMerchant, normalEmail, signIn } from "@/lib/session";

/** Signs a merchant in with their email and password. */
export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const email = normalEmail(b.email);
  if (!email || typeof b.password !== "string" || !b.password) return Response.json({ error: "Enter your email and password." }, { status: 400 });
  // Vercel sets x-forwarded-for itself (callers can't forge it there); the throttle relies on that.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const error = await signIn(email, b.password.slice(0, 200), ip);
  if (error) return Response.json({ error }, { status: 401 });
  return Response.json({ ok: true, merchant: await currentMerchant() });
}
