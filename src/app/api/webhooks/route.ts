/** GET lists the signed-in merchant's webhook endpoints (secrets hidden in the demo account); POST adds one (not in the demo account). */
import { currentMerchant } from "@/lib/session";
import { createEndpoint, listEndpoints, readWebhookUrl } from "@/lib/webhooks";

export async function GET() {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  const endpoints = await listEndpoints(me.id);
  return Response.json({ endpoints: me.demo ? endpoints.map((e) => ({ ...e, secret: "hidden in the demo account" })) : endpoints });
}

export async function POST(req: Request) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "Webhooks can't be added in the demo account." }, { status: 403 });
  const url = await readWebhookUrl(((await req.json().catch(() => ({}))) as Record<string, unknown>).url);
  if (typeof url !== "string") return Response.json(url, { status: 400 });
  return Response.json({ endpoint: await createEndpoint(me.id, url) }, { status: 201 });
}
