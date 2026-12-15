import { listBanks } from "@/lib/partner";

/** Nigerian banks the partner can pay out to. */
export async function GET() {
  try {
    const banks = await listBanks();
    return Response.json({ banks: banks.map((b) => ({ name: b.name, code: b.code })).sort((a, b) => a.name.localeCompare(b.name)) });
  } catch (e) {
    return Response.json({ error: `Couldn't load banks: ${(e as Error).message}` }, { status: 502 });
  }
}
