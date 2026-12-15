import Anthropic from "@anthropic-ai/sdk";
import { askAssistant, storeFacts } from "@/lib/assistant";
import { helpAllowed, readHistory } from "@/lib/help";
import { currentMerchant } from "@/lib/session";

/**
 * Checkout Assist: POST { question, history? } → { answer }. Signed-in merchants only; it reads their own store,
 * links, payments and payouts and answers from those and Checkout's guides. Read-only.
 */
export async function POST(req: Request) {
  const me = await currentMerchant();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  const raw = await req.json().catch(() => null);
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const question = typeof b.question === "string" ? b.question.trim() : "";
  if (question.length < 2) return Response.json({ error: "Type a question first." }, { status: 400 });
  if (question.length > 500) return Response.json({ error: "Please keep your question under 500 characters." }, { status: 400 });
  // Per merchant, plus the global hourly cap. The shared demo account is limited per visitor, so one can't use up everyone's.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!(await helpAllowed(me.demo ? `assist:${me.id}:${ip}` : `assist:${me.id}`).catch(() => false)))
    return Response.json({ error: "That's a lot of questions for now. Please try again in a few minutes." }, { status: 429 });
  try {
    const answer = await askAssistant(question, readHistory(b.history), await storeFacts(me));
    return Response.json({ answer: answer ?? "Sorry, I can't help with that one." });
  } catch (e) {
    const status = e instanceof Anthropic.RateLimitError ? 429 : 503;
    console.error("assistant failed:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : (e as Error).message);
    return Response.json({ error: "Checkout Assist isn't available right now. Please try again shortly." }, { status });
  }
}
