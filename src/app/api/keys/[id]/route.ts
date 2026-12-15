/** DELETE: revokes one of the signed-in merchant's API keys. Not allowed in the demo account. */
import { revokeApiKey } from "@/lib/apikeys";
import { currentMerchant } from "@/lib/session";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/keys/[id]">) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "API keys can't be revoked in the demo account." }, { status: 403 });
  const ok = await revokeApiKey((await ctx.params).id, me.id);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Key not found." }, { status: 404 });
}
