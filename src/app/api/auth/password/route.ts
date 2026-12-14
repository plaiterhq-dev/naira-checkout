import { currentMerchant, setFirstPassword } from "@/lib/session";

/** Lets an account from before passwords set one, while it is still signed in. */
export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const error = await setFirstPassword(typeof b.password === "string" ? b.password : "");
  if (error) return Response.json({ error }, { status: 400 });
  return Response.json({ ok: true, merchant: await currentMerchant() });
}
