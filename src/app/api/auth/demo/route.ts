import { currentMerchant, demoEmail, startDemoSession } from "@/lib/session";

/** Whether this server offers the shared demo account (for hackathon judges). */
export async function GET() {
  return Response.json({ enabled: Boolean(demoEmail()) });
}

/** Signs in to the demo account, no email code needed. Bank and store settings stay read-only in it. */
export async function POST() {
  const error = await startDemoSession();
  if (error) return Response.json({ error }, { status: 404 });
  return Response.json({ ok: true, merchant: await currentMerchant() });
}
