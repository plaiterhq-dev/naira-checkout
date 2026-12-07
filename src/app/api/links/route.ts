import { encodeLink, validateTerms } from "@/lib/link";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const terms = validateTerms(body);
  if (typeof terms === "string") return Response.json({ error: terms }, { status: 400 });
  const token = encodeLink(terms);
  const origin = new URL(req.url).origin;
  return Response.json({ url: `${origin}/pay/${token}`, terms });
}
