"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Busy, field } from "./ui";

type Source = { id: string; title: string };
type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; sources: Source[]; error?: boolean };

const noop = () => () => {};

const SUGGESTIONS = [
  "How do I pay from an exchange?",
  "Which coin should I pick?",
  "What if the countdown runs out?",
];

/**
 * "Need help paying?": a chat button at the bottom right of the checkout that opens a small help chat. The buyer asks
 * in their own words; answers come from Checkout's help articles and this checkout's details (/api/help).
 */
export function BuyerHelp({ checkoutId, hidden = false }: { checkoutId: string; hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const lastAnswer = useRef<HTMLDivElement>(null);

  // Rendered into <body> (so the page's own animations and stacking never move or hide it), once in the browser.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  // The "Sending…" pill takes the bottom of the screen once coins arrive: step aside for it.
  if (hidden && open) setOpen(false);

  const show = () => {
    setOpen(true);
    setTimeout(() => input.current?.focus(), 0);
  };

  // A new answer scrolls to its start, so a long one reads from the top; otherwise stay at the newest line.
  useEffect(() => {
    if (!open) return;
    const last = messages[messages.length - 1];
    if (!busy && last?.role === "assistant" && lastAnswer.current) lastAnswer.current.scrollIntoView({ block: "start", behavior: "smooth" });
    else list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  const close = () => {
    setOpen(false);
    setTimeout(() => launcher.current?.focus(), 0);
  };

  async function ask(text: string) {
    const q = text.trim();
    if (q.length < 2 || busy) return;
    // Earlier questions that got a real answer, with that answer, so follow-ups make sense.
    const history = messages
      .filter((m, i) => !(m.role === "assistant" && m.error) && !(m.role === "user" && (messages[i + 1] as Message | undefined)?.role === "assistant" && (messages[i + 1] as { error?: boolean }).error))
      .filter((m, i, all) => !(m.role === "user" && i === all.length - 1))
      .map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setBusy(true);
    let reply: Message;
    try {
      const res = await fetch("/api/help", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: q, checkout: checkoutId, history }),
      });
      const j = await res.json().catch(() => ({}));
      reply = j.answer
        ? { role: "assistant", text: j.answer, sources: j.sources ?? [] }
        : { role: "assistant", text: j.error || "Something went wrong. Please try again.", sources: j.sources ?? [], error: true };
    } catch {
      reply = { role: "assistant", text: "Couldn't reach Checkout. Check your connection and try again.", sources: [], error: true };
    }
    setMessages((m) => [...m, reply]);
    setBusy(false);
    setTimeout(() => input.current?.focus(), 0);
  }

  if (!mounted || hidden) return null;
  return createPortal(
    <>
      {!open && (
        <button
          ref={launcher}
          type="button"
          aria-haspopup="dialog"
          aria-label="Need help paying?"
          onClick={show}
          className="press fixed bottom-5 right-5 z-[60] flex items-center gap-2 h-12 px-3.5 sm:pl-4 sm:pr-5 rounded-full bg-ink text-paper text-[15px] font-medium shadow-[0_8px_30px_rgba(0,0,0,0.45)] hover:bg-white"
        >
          <IconChat />
          <span className="hidden sm:inline">Need help paying?</span>
        </button>
      )}

      {open && (
        <section
          id="ck-help"
          role="dialog"
          aria-labelledby="ck-help-title"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
          className="help-pop fixed z-[60] bottom-5 right-5 w-[min(400px,calc(100vw-2.5rem))] h-[min(600px,calc(100dvh-2.5rem))] flex flex-col rounded-2xl border border-line bg-side shadow-[0_16px_60px_rgba(0,0,0,0.55)] overflow-hidden"
        >
          <header className="flex items-center gap-3 px-4 h-16 border-b border-line shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" aria-hidden className="h-8 w-8 shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 id="ck-help-title" className="text-[15px] leading-tight">
                Help with this payment
              </h2>
              <p className="text-[12px] text-faint truncate">Answers from Checkout&rsquo;s help articles</p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close help"
              className="press h-9 w-9 shrink-0 grid place-items-center rounded-full text-faint hover:text-ink hover:bg-card"
            >
              <IconClose />
            </button>
          </header>

          {/* Always mounted, so screen readers announce each answer when it arrives. */}
          <div ref={list} aria-live="polite" aria-relevant="additions" aria-busy={busy} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            <Bubble side="left">
              Hi! Ask me anything about paying this checkout: which coin to pick, paying from a wallet or an exchange, or the countdown.
            </Bubble>
            {messages.length === 0 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="press rounded-full border border-line bg-card px-3 h-8 text-[13px] text-muted hover:text-ink"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <Bubble key={i} side="right">
                  {m.text}
                </Bubble>
              ) : (
                <div key={i} ref={i === messages.length - 1 ? lastAnswer : undefined} className="space-y-1.5 scroll-mt-3">
                  <Bubble side="left" error={m.error}>
                    {m.text}
                  </Bubble>
                  {m.sources.length > 0 && (
                    <p className="text-[12px] text-faint pl-1">
                      {m.error ? "" : "From our help articles: "}
                      {m.sources.map((s, j) => (
                        <span key={s.id}>
                          {j > 0 && ", "}
                          <a href={`/help#${s.id}`} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">
                            {s.title}
                          </a>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              ),
            )}
            {busy && (
              <div className="text-[13px] text-faint pl-1">
                <Busy>Asking…</Busy>
              </div>
            )}
          </div>

          <div className="border-t border-line px-3 pt-3 pb-2 shrink-0 space-y-2">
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
                autoComplete="off"
                className={`${field} flex-1 min-w-0 text-[16px] sm:text-[15px]`}
              />
              <button
                type="submit"
                aria-label="Send"
                disabled={busy || question.trim().length < 2}
                className="press h-11 w-11 shrink-0 grid place-items-center rounded-lg bg-ink text-paper hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-ink"
              >
                <IconSend />
              </button>
            </form>
            <p className="text-[11px] leading-snug text-faint px-1">
              Answers are written by AI and can be wrong. Always check the amount and address on the checkout.
            </p>
          </div>
        </section>
      )}
    </>,
    document.body,
  );
}

function Bubble({ side, error, children }: { side: "left" | "right"; error?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex ${side === "right" ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed whitespace-pre-line ${
          side === "right" ? "bg-ink text-paper rounded-br-md" : `bg-card rounded-bl-md ${error ? "text-red" : ""}`
        }`}
      >
        {children}
      </p>
    </div>
  );
}

function IconChat() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function IconSend() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}
