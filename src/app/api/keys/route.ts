import { createApiKey, keyMode, listApiKeys } from "@/lib/apikeys";
import { currentMerchant } from "@/lib/session";

export async function GET() {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  return Response.json({ mode: keyMode(), keys: await listApiKeys(me.id) });
}

/** The full secret is returned only here, once. */
export async function POST() {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "API keys can't be created in the demo account." }, { status: 403 });
  return Response.json({ key: await createApiKey(me.id) }, { status: 201 });
}
