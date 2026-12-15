import type { Metadata } from "next";
import { Attribution, Dot, TopBar } from "@/components/ui";
import { HELP_ARTICLES } from "@/lib/help-articles";

export const metadata: Metadata = { title: "Help paying" };

/** The buyer help articles in full, linked from every checkout. */
export default function HelpPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <TopBar right={<Attribution />}>
        <span>Help</span>
        <Dot />
        <span className="text-muted">Paying with crypto on Checkout</span>
      </TopBar>
      <main className="w-full max-w-[764px] mx-auto px-5 pt-16 pb-24 space-y-10">
        <nav aria-label="Articles" className="flex flex-wrap gap-2">
          {HELP_ARTICLES.map((a) => (
            <a key={a.id} href={`#${a.id}`} className="rounded-full border border-line bg-card px-3 h-8 inline-flex items-center text-[13px] text-muted hover:text-ink">
              {a.title}
            </a>
          ))}
        </nav>
        {HELP_ARTICLES.map((a) => (
          <section key={a.id} id={a.id} className="space-y-3 scroll-mt-20">
            <h2 className="text-[18px]">{a.title}</h2>
            <p className="text-[15px] text-muted leading-relaxed">{a.body}</p>
          </section>
        ))}
      </main>
    </div>
  );
}
