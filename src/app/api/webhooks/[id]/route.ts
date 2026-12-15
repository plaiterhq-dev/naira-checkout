/** DELETE: switches off one of the signed-in merchant's webhook endpoints. Not allowed in the demo account. */
import { currentMerchant } from "@/lib/session";
import { disableEndpoint } from "@/lib/webhooks";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/webhooks/[id]">) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "Webhooks can't be removed in the demo account." }, { status: 403 });
  const ok = await disableEndpoint((await ctx.params).id, me.id);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Endpoint not found." }, { status: 404 });
}
