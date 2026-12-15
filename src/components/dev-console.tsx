"use client";

/** Developer settings: create and revoke API keys; add, test and remove webhook endpoints. */
import { useEffect, useState } from "react";
import { Busy, button, Card, field, IconCheck, RowsSkeleton, Spinner, Thiing } from "./ui";
import { useFlash } from "@/lib/use-flash";

type Key = { id: string; prefix: string; created_at: string; last_used_at: string | null };
type Endpoint = {
  id: string;
  url: string;
  secret: string;
  last: { event: string; status_code: number | null; last_error: string | null; created_at: string } | null;
};

const send = (url: string, method: string, body?: unknown) =>
  fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
    .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
    .catch(() => ({ ok: false, d: { error: "Network error. Try again." } }));

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(iso).toLocaleDateString("en-GB");
};

function Copy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useFlash<boolean>(false);
  return (
    <button type="button" className={`${button.ghost} whitespace-nowrap min-w-[92px]`} onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true))}>
      {done ? (
        <span className="flash inline-flex items-center gap-1.5 text-green">
          <IconCheck />
          Copied
        </span>
      ) : (
        label
      )}
    </button>
  );
}

/** Secret keys and webhook endpoints for the signed-in merchant. */
export function DevConsole() {
  const [mode, setMode] = useState<"test" | "live">("test");
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [fresh, setFresh] = useState<{ id: string; secret: string } | null>(null);
  const [hooks, setHooks] = useState<Endpoint[] | null>(null);
  const [url, setUrl] = useState("");
  const [hookErr, setHookErr] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const [tests, setTests] = useState<Record<string, string>>({});
  const [making, setMaking] = useState(false);
  const [adding, setAdding] = useState(false);

  const loadHooks = () =>
    fetch("/api/webhooks")
      .then((r) => r.json())
      .then((d) => setHooks(d.endpoints ?? []))
      .catch(() => setHooks([]));

  useEffect(() => {
    let live = true;
    fetch("/api/keys")
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        setKeys(d.keys ?? []);
        if (d.mode) setMode(d.mode);
      })
      .catch(() => live && setKeys([]));
    fetch("/api/webhooks")
      .then((r) => r.json())
      .then((d) => live && setHooks(d.endpoints ?? []))
      .catch(() => live && setHooks([]));
    return () => {
      live = false;
    };
  }, []);

  async function newKey() {
    setMaking(true);
    const { ok, d } = await send("/api/keys", "POST");
    setMaking(false);
    if (!ok) return;
    setFresh({ id: d.key.id, secret: d.key.secret });
    setKeys((k) => [{ id: d.key.id, prefix: d.key.prefix, created_at: new Date().toISOString(), last_used_at: null }, ...(k ?? [])]);
  }

  async function revoke(id: string) {
    const { ok } = await send(`/api/keys/${id}`, "DELETE");
    if (ok) {
      setKeys((k) => (k ?? []).filter((x) => x.id !== id));
      if (fresh?.id === id) setFresh(null);
    }
  }

  async function addHook(e: React.FormEvent) {
    e.preventDefault();
    setHookErr("");
    setAdding(true);
    const { ok, d } = await send("/api/webhooks", "POST", { url });
    setAdding(false);
    if (!ok) return setHookErr(d.error ?? "Couldn't add it.");
    setUrl("");
    setShown(d.endpoint.id);
    loadHooks();
  }

  async function test(id: string) {
    setTests((t) => ({ ...t, [id]: "Sending…" }));
    const { d } = await send(`/api/webhooks/${id}/test`, "POST");
    setTests((t) => ({ ...t, [id]: d.ok ? `Delivered, your server answered ${d.status}` : `Failed: ${d.error ?? "no answer"}` }));
    loadHooks();
  }

  async function removeHook(id: string) {
    const { ok } = await send(`/api/webhooks/${id}`, "DELETE");
    if (ok) setHooks((h) => (h ?? []).filter((x) => x.id !== id));
  }

  return (
    <div className="reveal space-y-10">
      <Card title="Secret keys" info="Use a secret key from your server only. Never put it in a web page or app.">
        <div className="p-6 space-y-5">
          <p className="text-[14px] text-faint">
            {mode === "test"
              ? "This server uses the conversion partner’s sandbox, so keys start sk_test_ and no real money moves."
              : "This server is live. Keys start sk_live_ and move real money."}
          </p>
          {fresh && (
            <div className="rounded-xl border border-green/40 bg-card p-4 space-y-3 morph-in">
              <div className="text-[14px]">Copy your new key now. For your safety it won’t be shown again.</div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-[14px] break-all flex-1 min-w-0">{fresh.secret}</span>
                <Copy text={fresh.secret} />
              </div>
            </div>
          )}
          {keys === null ? (
            <RowsSkeleton rows={2} label="Loading keys" />
          ) : keys.length === 0 ? (
            <div className="flex flex-col items-center text-center gap-2 py-4">
              <Thiing name="key" size={64} />
              <p className="text-[14px] text-faint">No keys yet.</p>
            </div>
          ) : (
            <div className="reveal-list divide-y divide-line rounded-xl border border-line overflow-hidden">
              {keys.map((k, i) => (
                <div key={k.id} style={{ "--i": i } as React.CSSProperties} className="flex items-center gap-4 px-4 h-14 text-[14px] hover:bg-card/60">
                  <span className="flex-1 truncate">{k.prefix}</span>
                  <span className="hidden sm:inline text-faint">{k.last_used_at ? `Used ${ago(k.last_used_at)}` : `Made ${ago(k.created_at)}`}</span>
                  <button onClick={() => revoke(k.id)} className="text-faint hover:text-red underline underline-offset-2">
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
          <button onClick={newKey} disabled={making} className={button.primary}>
            {making ? <Busy>Creating…</Busy> : "Create a secret key"}
          </button>
        </div>
      </Card>

      <Card title="Webhooks" info="We POST a signed event to these addresses when a checkout is paid.">
        <div className="p-6 space-y-5">
          {hooks === null && <RowsSkeleton rows={1} label="Loading webhooks" />}
          {hooks && hooks.length > 0 && (
            <div className="reveal-list space-y-3">
              {hooks.map((h, i) => (
                <div key={h.id} style={{ "--i": i } as React.CSSProperties} className="rounded-xl border border-line p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-[14px]">
                    <span className="flex-1 min-w-0 break-all">{h.url}</span>
                    <button onClick={() => test(h.id)} disabled={tests[h.id] === "Sending…"} className={button.ghost}>
                      {tests[h.id] === "Sending…" ? <Busy>Sending…</Busy> : "Send a test event"}
                    </button>
                    <button onClick={() => removeHook(h.id)} className="text-faint hover:text-red underline underline-offset-2">
                      Remove
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[13px] text-faint">
                    <span>Signing secret:</span>
                    <span className="break-all text-muted">{shown === h.id ? h.secret : "whsec_••••••••"}</span>
                    <button onClick={() => setShown(shown === h.id ? null : h.id)} className="underline underline-offset-2 hover:text-muted">
                      {shown === h.id ? "Hide" : "Reveal"}
                    </button>
                    {shown === h.id && <Copy text={h.secret} />}
                  </div>
                  {tests[h.id] === "Sending…" ? (
                    <div className="text-[13px] text-muted inline-flex items-center gap-2">
                      <Spinner /> Sending a test event…
                    </div>
                  ) : (tests[h.id] || h.last) && (
                    <div
                      className={`flash text-[13px] ${
                        tests[h.id] ? (tests[h.id].startsWith("Failed") ? "text-red" : "text-green") : h.last?.last_error ? "text-red" : "text-green"
                      }`}
                    >
                      {tests[h.id] ??
                        `Last: ${h.last!.event}, ${h.last!.last_error ? h.last!.last_error : `answered ${h.last!.status_code}`}, ${ago(h.last!.created_at)}`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          <form onSubmit={addHook} className="flex flex-col sm:flex-row gap-3">
            <input className={field} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourshop.com/webhooks/checkout" />
            <button disabled={adding} className={`${button.primary} whitespace-nowrap h-11`}>
              {adding ? <Busy>Adding…</Busy> : "Add endpoint"}
            </button>
          </form>
          {hookErr && <p className="text-[14px] text-red flash">{hookErr}</p>}
        </div>
      </Card>
    </div>
  );
}
