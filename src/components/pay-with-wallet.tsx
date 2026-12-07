"use client";

import { useEffect, useState } from "react";
import { VersionedTransaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { HiddenToken, PayOption, Quote } from "@/lib/checkout";
import { formatNgn, formatToken } from "@/lib/quote";
import { button, IconWallet } from "./ui";
import { WalletChip } from "./wallet-avatar";

type Options = { options: PayOption[]; hidden: HiddenToken[]; error?: string };
type Route = {
  direct: boolean;
  inAmount: number;
  maxInAmount: number;
  vsCoingeckoPct: number | null;
  route: string[];
  error?: string;
};
export type Paid = { signature: string; symbol: string; inAmount: number | null };

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then((r) => r.json())
    .catch(() => ({ error: "Network error. Try again." }));

export function PayWithWallet({
  link,
  quote,
  onPaid,
  onSending,
  priceNgnLabel,
}: {
  link: string;
  quote: Quote;
  onPaid: (p: Paid) => void;
  /** Told when the transaction is sent (with its token's image), and with null if it then fails. */
  onSending?: (s: { signature: string; image: string | null } | null) => void;
  priceNgnLabel: string;
}) {
  const { publicKey, disconnect, connecting, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const { setVisible } = useWalletModal();
  // Dev only: ?as=<address> previews the checkout as that wallet (read-only), for testing without an extension.
  const [devAs] = useState(() =>
    process.env.NODE_ENV === "development" && typeof window !== "undefined"
      ? (new URLSearchParams(window.location.search).get("as") ?? "")
      : "",
  );
  const owner = publicKey?.toBase58() ?? devAs;
  const canSign = Boolean(publicKey);

  const [data, setData] = useState<{ key: string; res: Options } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [route, setRoute] = useState<{ key: string; res: Route } | null>(null);
  const [step, setStep] = useState<"idle" | "building" | "signing" | "confirming">("idle");
  const [payError, setPayError] = useState("");

  const optionsKey = `${owner}:${quote.sig}`;
  useEffect(() => {
    if (!owner) return;
    let live = true;
    post("/api/options", { link, quote, owner }).then((res: Options) => live && setData({ key: `${owner}:${quote.sig}`, res }));
    return () => {
      live = false;
    };
  }, [owner, link, quote]);

  const loaded = data?.key === optionsKey ? data.res : null;
  const options = loaded?.options ?? [];
  const selected = options.find((o) => o.mint === picked && o.enough) ?? options.find((o) => o.enough) ?? null;

  const selectedMint = selected?.mint;
  const routeKey = `${selectedMint}:${quote.sig}`;
  useEffect(() => {
    if (!selectedMint) return;
    let live = true;
    post("/api/route-quote", { link, quote, inputMint: selectedMint }).then(
      (res: Route) => live && setRoute({ key: `${selectedMint}:${quote.sig}`, res }),
    );
    return () => {
      live = false;
    };
  }, [selectedMint, link, quote]);
  const r = route?.key === routeKey ? route.res : null;

  async function pay() {
    if (!selected || !publicKey) return;
    setPayError("");
    setStep("building");
    const built = await post("/api/build-tx", { link, quote, payer: publicKey.toBase58(), inputMint: selected.mint });
    if (built.error) {
      setPayError(built.error);
      setStep("idle");
      return;
    }
    let signature: string;
    try {
      setStep("signing");
      const tx = VersionedTransaction.deserialize(Uint8Array.from(atob(built.tx), (c) => c.charCodeAt(0)));
      signature = await sendTransaction(tx, connection, { maxRetries: 3 });
    } catch (e) {
      const msg = (e as Error).message || "";
      setPayError(
        /reject|declin|cancel/i.test(msg)
          ? "You cancelled in your wallet. Nothing was paid."
          : `Your wallet couldn't send it. ${msg}`,
      );
      setStep("idle");
      return;
    }
    setStep("confirming");
    onSending?.({ signature, image: selected.image ?? null });
    // Poll our server until the chain shows the payment (about 90 seconds at most).
    for (let i = 0; i < 45; i++) {
      await new Promise((s) => setTimeout(s, 2000));
      const st = await fetch(`/api/receipt?sig=${signature}&link=${encodeURIComponent(link)}`)
        .then((x) => x.json())
        .catch(() => ({ status: "pending" }));
      if (st.status === "confirmed") {
        onPaid({ signature, symbol: selected.symbol, inAmount: built.inAmount });
        return;
      }
      if (st.status === "failed") {
        onSending?.(null);
        setPayError("The payment failed onchain. Only the network fee was spent. Get a new rate and try again.");
        setStep("idle");
        return;
      }
    }
    onSending?.(null);
    setPayError(`Still waiting for the network. Check transaction ${short(signature)} before paying again.`);
    setStep("idle");
  }

  if (!owner) {
    return (
      <div className="rounded-2xl border border-line bg-side p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div className="flex items-center gap-3 text-[15px]">
          <span className="text-muted">
            <IconWallet />
          </span>
          <span>Pay {priceNgnLabel} with any Solana token you hold</span>
        </div>
        <button onClick={() => setVisible(true)} disabled={connecting} className={button.primary}>
          {connecting ? "Connecting…" : "Connect wallet"}
        </button>
      </div>
    );
  }

  const busy = step !== "idle";
  const label =
    step === "building"
      ? "Preparing…"
      : step === "signing"
        ? "Approve in your wallet…"
        : step === "confirming"
          ? "Confirming on Solana…"
          : selected
            ? r && !r.error && !r.direct
              ? `Pay ${formatToken(r.inAmount)} ${selected.symbol}`
              : `Pay with ${selected.symbol}`
            : "Pay";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between text-[15px]">
        <span>
          <span className="text-muted">Pay with</span>
          <span className="text-faint"> {options.length || ""}</span>
        </span>
        <span className="text-[13px] text-faint">
          <WalletChip address={owner} size={16} className="align-middle" /> ·{" "}
          <button onClick={() => disconnect()} disabled={busy} className="hover:text-muted underline underline-offset-2">
            Change wallet
          </button>
        </span>
      </div>

      {!loaded ? (
        <p className="text-[15px] text-faint">Pricing your tokens in naira…</p>
      ) : loaded.error ? (
        <p className="text-[15px] text-red">{loaded.error}</p>
      ) : (
        <>
          {options.length === 0 && (
            <p className="text-[15px] text-muted">
              None of your tokens can pay this. You need SOL, USDC or a token with an active market.
            </p>
          )}
          <div className="-mx-2">
            {options.map((o) => {
              const on = selected?.mint === o.mint;
              return (
                <label
                  key={o.mint}
                  className={`flex items-center gap-3 rounded-xl px-2 h-12 text-[15px] ${
                    !o.enough ? "opacity-40" : on ? "bg-card" : "cursor-pointer hover:bg-side"
                  }`}
                >
                  <input
                    type="radio"
                    name="token"
                    className="sr-only"
                    disabled={!o.enough || busy}
                    checked={on}
                    onChange={() => setPicked(o.mint)}
                  />
                  {o.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.image} alt="" className="h-6 w-6 rounded-md" />
                  ) : (
                    <span className="h-6 w-6 rounded-md bg-card" />
                  )}
                  <span className="w-20 truncate">{o.symbol}</span>
                  <span className="flex-1 truncate text-faint text-[13px]">
                    {o.enough
                      ? `You hold ${formatToken(o.amount)} · ${formatNgn(o.valueNgn, 0)}`
                      : `Not enough · you hold ${formatToken(o.amount)}`}
                  </span>
                  <span className="text-muted">≈ {formatToken(o.needAmount)}</span>
                </label>
              );
            })}
          </div>

          {loaded.hidden.length > 0 && (
            <details className="text-[13px] text-faint">
              <summary className="cursor-pointer hover:text-muted">
                {loaded.hidden.length} {loaded.hidden.length === 1 ? "token" : "tokens"} hidden: no market or too little
                liquidity to swap safely
              </summary>
              <ul className="mt-2 space-y-0.5 pl-4">
                {loaded.hidden.slice(0, 20).map((h) => (
                  <li key={h.mint}>
                    {h.symbol ?? short(h.mint)}: {h.reason}
                  </li>
                ))}
                {loaded.hidden.length > 20 && <li>and {loaded.hidden.length - 20} more</li>}
              </ul>
            </details>
          )}

          {selected && (
            <div className="rounded-2xl border border-line bg-side p-5 text-[15px] space-y-2">
              {!r ? (
                <p className="text-faint">Finding the best route…</p>
              ) : r.error ? (
                <p className="text-red">{r.error}</p>
              ) : r.direct ? (
                <p className="text-muted">You send USDC directly. No swap needed.</p>
              ) : (
                <>
                  <p className="flex justify-between">
                    <span className="text-muted">You spend</span>
                    <span>
                      {formatToken(r.inAmount)} {selected.symbol}
                    </span>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-muted">At most, if the price moves</span>
                    <span className="text-muted">
                      {formatToken(r.maxInAmount)} {selected.symbol}
                    </span>
                  </p>
                  <p className="text-[13px] text-faint pt-1">
                    Swapped through {r.route.join(" and ")}
                    {r.vsCoingeckoPct !== null && (
                      <>
                        ,{" "}
                        <span className={r.vsCoingeckoPct > 3 ? "text-red" : r.vsCoingeckoPct <= 1 ? "text-green" : ""}>
                          {Math.abs(r.vsCoingeckoPct).toFixed(1)}% {r.vsCoingeckoPct >= 0 ? "above" : "below"}
                        </span>{" "}
                        the Coingecko price
                      </>
                    )}
                  </p>
                </>
              )}
            </div>
          )}
        </>
      )}

      {payError && <p className="text-[15px] text-red">{payError}</p>}

      <button
        onClick={pay}
        disabled={!canSign || !selected || !r || Boolean(r.error) || busy}
        className={`${button.primary} w-full h-12`}
      >
        {label}
      </button>
      {!canSign && <p className="text-[13px] text-faint text-center">Preview only. Connect a wallet to pay.</p>}
    </div>
  );
}
