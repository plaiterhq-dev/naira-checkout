import { currentMerchant, demoEmail, signupsOpen, startDemoSession } from "@/lib/session";

/** Whether this server offers the shared demo account (for hackathon judges), and whether new accounts can be made. */
export async function GET() {
  return Response.json({ enabled: Boolean(demoEmail()), signups: signupsOpen() });
}

/** Signs in to the demo account, no password needed. Bank and store settings stay read-only in it. */
export async function POST() {
  const error = await startDemoSession();
  if (error) return Response.json({ error }, { status: 404 });
  return Response.json({ ok: true, merchant: await currentMerchant() });
}
