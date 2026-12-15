import "server-only";
import { createHash } from "node:crypto";
import { HELP_ARTICLES, type HelpArticle } from "./help-articles";
import { one, q } from "./db";

/**
 * The help articles (written for buyers, shown at /help) as a searchable table, for Checkout Assist: the question is
 * matched with Postgres full-text search. The articles live in the repo and are copied into the database when they
 * change. Also the shared rate limit and chat-history parsing for the assistant.
 */
const TOP = 3;

let seeded: Promise<void> | null = null;

/** Copies the articles into help_passages when their content changed (tracked by a hash in help_meta). */
function seed() {
  return (seeded ??= (async () => {
    const hash = createHash("sha256").update(JSON.stringify(HELP_ARTICLES)).digest("hex");
    const have = await one<{ value: string }>("select value from help_meta where key = 'articles_hash'");
    if (have?.value === hash) return;
    // Upserts, then removes articles that were dropped: safe if two instances seed at once, and searches never see an empty table.
    for (const a of HELP_ARTICLES) {
      await q(
        `insert into help_passages (id, title, body, tsv)
         values ($1, $2, $3, setweight(to_tsvector('english', $2), 'A') || setweight(to_tsvector('english', $3), 'B'))
         on conflict (id) do update set title = excluded.title, body = excluded.body, tsv = excluded.tsv`,
        [a.id, a.title, a.body],
      );
    }
    await q("delete from help_passages where not (id = any($1::text[]))", [HELP_ARTICLES.map((a) => a.id)]);
    await q(
      "insert into help_meta (key, value) values ('articles_hash', $1) on conflict (key) do update set value = excluded.value",
      [hash],
    );
  })().catch((e) => {
    seeded = null; // try again on the next question
    throw e;
  }));
}

/** The articles that best match a question: any of its words, stemmed, ranked by Postgres. */
export async function searchHelp(question: string): Promise<HelpArticle[]> {
  await seed();
  // Letters and digits in any script; nothing else reaches to_tsquery.
  const words = [...new Set(question.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])].slice(0, 30);
  const rows = words.length
    ? await q<HelpArticle>(
        `select id, title, body from help_passages, to_tsquery('english', $1) query
         where tsv @@ query order by ts_rank_cd(tsv, query) desc limit ${TOP}`,
        [words.map((w) => `${w}:*`).join(" | ")],
      ).catch(() => [])
    : [];
  if (rows.length) return rows;
  // Nothing matched (a greeting, a typo): fall back to the general articles.
  return HELP_ARTICLES.filter((a) => ["how-to-pay", "problems", "exact-amount"].includes(a.id));
}

/** At most 15 questions per address per 10 minutes, and 400 an hour in all, to keep the cost bounded. */
export async function helpAllowed(key: string): Promise<boolean> {
  const [n] = await q<{ mine: number; all: number }>(
    `with ins as (insert into help_requests (ip) values ($1) returning 1)
     select (select count(*)::int from help_requests where ip = $1 and at > now() - interval '10 minutes') + 1 as mine,
            (select count(*)::int from help_requests where at > now() - interval '1 hour') + 1 as all`,
    [key],
  );
  if (Math.random() < 0.02) await q("delete from help_requests where at < now() - interval '1 day'");
  return n.mine <= 15 && n.all <= 400;
}


/** An earlier turn of the same chat, as the browser sent it back. */
export type HelpTurn = { role: "user" | "assistant"; text: string };

/** The last six turns, alternating and starting with the user, each trimmed; anything malformed is dropped. */
export function readHistory(raw: unknown): HelpTurn[] {
  if (!Array.isArray(raw)) return [];
  const turns = raw
    .slice(-12)
    .filter((t): t is { role: string; text: string } => !!t && typeof t === "object" && typeof t.text === "string" && (t.role === "user" || t.role === "assistant"))
    .map((t) => ({ role: t.role as HelpTurn["role"], text: t.text.trim().slice(0, t.role === "user" ? 500 : 1500) }))
    .filter((t) => t.text.length > 0)
    .slice(-6);
  const out: HelpTurn[] = [];
  for (const t of turns) {
    if (out.length === 0) {
      if (t.role === "user") out.push(t);
    } else if (out[out.length - 1].role === t.role) out[out.length - 1] = t; // keep the newer of two same-role turns
    else out.push(t);
  }
  // The newest question is sent on its own, so the history must end with an answer.
  if (out.length && out[out.length - 1].role === "user") out.pop();
  return out;
}
