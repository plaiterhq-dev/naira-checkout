import Anthropic from "@anthropic-ai/sdk";
import { formatMoney, payableText } from "@/lib/currencies";
import { getCheckout, latestDeposit } from "@/lib/gateway";
import { answerHelp, helpAllowed, searchHelp, type CheckoutFacts } from "@/lib/help";

/**
 * Buyer help: POST { question, checkout? } → { answer, sources }. The answer comes from Claude, grounded in the
 * help articles that best match the question and in what the buyer can already see on their checkout.
 */
export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const question = typeof b.question === "string" ? b.question.trim() : "";
  if (question.length < 2) return Response.json({ error: "Type a question first." }, { status: 400 });
  if (question.length > 500) return Response.json({ error: "Please keep your question under 500 characters." }, { status: 400 });

  // Help is for buyers on a real checkout: no checkout, no answer (keeps this from being an open model endpoint).
  const facts = typeof b.checkout === "string" && b.checkout.length < 100 ? await checkoutFacts(b.checkout) : null;
  if (!facts) return Response.json({ error: "Open this from a checkout page to ask a question." }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!(await helpAllowed(ip).catch(() => false)))
    return Response.json({ error: "Too many questions for now. Please try again in a few minutes." }, { status: 429 });

  let sources: { id: string; title: string }[] = [];
  try {
    const articles = await searchHelp(question);
    sources = articles.map((a) => ({ id: a.id, title: a.title }));
    const answer = await answerHelp(question, articles, facts);
    if (!answer)
      return Response.json({ answer: "Sorry, I can't help with that one. The articles below may answer it, or you can contact the merchant.", sources });
    return Response.json({ answer, sources });
  } catch (e) {
    // No credentials set up, or the API is down: still point the buyer at the right articles.
    const status = e instanceof Anthropic.RateLimitError ? 429 : 503;
    console.error("help answer failed:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : (e as Error).message);
    return Response.json(
      { error: sources.length ? "Help answers aren't available right now. These articles may help:" : "Help answers aren't available right now. Please try again shortly.", sources },
      { status },
    );
  }
}

/** Only what the buyer's own page already shows them. */
async function checkoutFacts(id: string): Promise<CheckoutFacts | null> {
  const c = await getCheckout(id).catch(() => null);
  if (!c) return null;
  const d = c.status === "open" ? await latestDeposit(c.id).catch(() => null) : null;
  // Same rule as the page (pay-checkout.tsx): coins seen or arriving beat the countdown; a pending address with
  // time left is live; any other address shows "This address expired".
  const msLeft = d ? new Date(d.expiresAt).getTime() - Date.now() : 0;
  const address: CheckoutFacts["address"] = !d
    ? "none"
    : d.seenSignature || d.status === "processing" || d.status === "funds_received"
      ? "arrived"
      : d.status === "pending" && msLeft > 0
        ? "live"
        : "expired";
  return {
    title: c.title,
    price: formatMoney(c.amount * (1 + c.markupPct / 100), c.currency),
    status: c.status === "open" ? "waiting for payment" : c.status,
    address,
    coin: d?.asset ?? null,
    amount: d && address === "live" ? `${payableText(d.amount, d.asset)} ${d.asset}` : null,
    minutesLeft: address === "live" ? Math.max(0, Math.round(msLeft / 60000)) : null,
  };
}
