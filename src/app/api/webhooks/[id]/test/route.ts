import { one } from "@/lib/db";
import { currentMerchant } from "@/lib/session";
import { deliver, eventBody } from "@/lib/webhooks";

/** Sends a signed checkout.test event now and reports what the endpoint answered. */
export async function POST(_req: Request, ctx: RouteContext<"/api/webhooks/[id]/test">) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (me.demo) return Response.json({ error: "Webhooks can't be tested in the demo account." }, { status: 403 });
  const e = await one<{ id: string; url: string; secret: string }>(
    "select id, url, secret from webhook_endpoints where id = $1 and merchant = $2 and disabled_at is null",
    [(await ctx.params).id, me.id],
  );
  if (!e) return Response.json({ error: "Endpoint not found." }, { status: 404 });
  const body = eventBody("checkout.test", { message: "A test event from your Checkout dashboard." });
  const r = await deliver(e, "test", "checkout.test", body);
  return Response.json({ ok: !r.error, status: r.status, error: r.error });
}
