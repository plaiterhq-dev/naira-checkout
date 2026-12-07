import { getNgnRate } from "@/lib/coingecko";

export async function GET() {
  try {
    return Response.json(await getNgnRate());
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
