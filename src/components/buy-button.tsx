"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Busy, button } from "./ui";

/** Makes a fresh checkout for this product (its own held price) and opens it. */
export function BuyButton({ handle, productId }: { handle: string; productId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function buy() {
    setBusy(true);
    setError("");
    const r = await fetch(`/api/store/${handle}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ product_id: productId }),
    })
      .then((x) => x.json())
      .catch(() => ({ error: "Network error. Try again." }));
    if (r.url) router.push(r.url);
    else {
      setError(r.error ?? "Something went wrong.");
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <button onClick={buy} disabled={busy} className={`${button.primary} w-full`}>
        {busy ? <Busy>Opening checkout…</Busy> : "Buy"}
      </button>
      {error && <p className="text-[13px] text-red flash">{error}</p>}
    </div>
  );
}
