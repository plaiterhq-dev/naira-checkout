"use client";

import { useRef, useState } from "react";
import { Busy, button, field } from "./ui";

type Source = { id: string; title: string };
type Reply = {
  question: string;
  answer?: string;
  error?: string;
  sources: Source[];
};

const SUGGESTIONS = [
  "How do I pay from an exchange?",
  "Which coin should I pick?",
  "What if the countdown runs out?",
];

/** "Need help paying?": the buyer asks in their own words; answers come from Checkout's help articles (/api/help). */
export function BuyerHelp({ checkoutId }: { checkoutId: string }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<Reply | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    setTimeout(() => trigger.current?.focus(), 0);
  };

  async function ask(text: string) {
    const q = text.trim();
    if (q.length < 2 || busy) return;
    setBusy(true);
    setQuestion(q);
    try {
      const res = await fetch("/api/help", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, checkout: checkoutId }),
      });
      const j = await res.json().catch(() => ({}));
      setReply({
        question: q,
        answer: j.answer,
        error: j.answer
          ? undefined
          : j.error || "Something went wrong. Please try again.",
        sources: j.sources ?? [],
      });
    } catch {
      setReply({
        question: q,
        error: "Couldn't reach Checkout. Check your connection and try again.",
        sources: [],
      });
    }
    setBusy(false);
  }

  if (!open)
    return (
      <div className="text-center">
        <button
          ref={trigger}
          type="button"
          aria-expanded={false}
          onClick={() => {
            setOpen(true);
            setTimeout(() => input.current?.focus(), 0);
          }}
          className="text-[14px] text-muted underline underline-offset-4 hover:text-ink"
        >
          Need help paying?
        </button>
      </div>
    );

  return (
    <section
      id="ck-help"
      aria-labelledby="ck-help-title"
      className="rounded-2xl border border-line bg-side p-5 space-y-4 reveal"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="ck-help-title" className="text-[16px]">
          Need help paying?
        </h2>
        <button
          type="button"
          onClick={close}
          aria-expanded={true}
          aria-controls="ck-help"
          className="text-[13px] text-faint hover:text-ink"
        >
          Close
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="flex gap-2"
      >
        <label htmlFor="ck-help-q" className="sr-only">
          Your question
        </label>
        <input
          id="ck-help-q"
          ref={input}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={500}
          placeholder="Ask anything about paying"
          className={field}
        />
        <button
          type="submit"
          disabled={busy || question.trim().length < 2}
          className={`${button.primary} h-11 shrink-0`}
        >
          {busy ? <Busy>Asking…</Busy> : "Ask"}
        </button>
      </form>

      {!reply && !busy && (
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => ask(s)}
              className="rounded-full border border-line bg-card px-3 h-8 text-[13px] text-muted hover:text-ink"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Always mounted, so screen readers announce the answer when it arrives. */}
      <div aria-live="polite" className="space-y-3">
        {busy && <span className="sr-only">Finding an answer…</span>}
        {reply && !busy && (
          <>
            {reply.answer ? (
              <p className="text-[15px] leading-relaxed whitespace-pre-line">
                {reply.answer}
              </p>
            ) : (
              <p className="text-[14px] text-red">{reply.error}</p>
            )}
            {reply.sources.length > 0 && (
              <div className="text-[13px] text-faint">
                {reply.answer ? "From our help articles: " : ""}
                {reply.sources.map((s, i) => (
                  <span key={s.id}>
                    {i > 0 && ", "}
                    <a
                      href={`/help#${s.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:text-ink"
                    >
                      {s.title}
                    </a>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[12px] text-faint">
              Answers are written by AI from Checkout&rsquo;s help articles and
              can be wrong. Always send the exact amount and address shown
              above.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
