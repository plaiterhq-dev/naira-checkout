"use client";

/** Bank account card: the merchant picks a bank, checks the account name and saves where their naira is paid. */
import { useEffect, useState } from "react";
import { useMerchant } from "./merchant";
import { Busy, button, Card, field, Thiing } from "./ui";

type Bank = { name: string; code: string };

const send = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
    .catch(() => ({ ok: false, d: { error: "Network error. Try again." } }));

/** Where the merchant's naira goes. We look up the name on the account before saving it. */
export function BankCard() {
  const { merchant, setMerchant } = useMerchant();
  const demo = Boolean(merchant?.demo);
  const [editing, setEditing] = useState(!merchant?.partner_recipient_id && !demo);
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [bankCode, setBankCode] = useState("");
  const [acct, setAcct] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => {
    if (!editing || banks) return;
    let live = true;
    fetch("/api/bank/banks")
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        if (d.error) setError(d.error);
        setBanks(d.banks ?? []);
      })
      .catch(() => live && setBanks([]));
    return () => {
      live = false;
    };
  }, [editing, banks]);

  async function check() {
    setBusy(true);
    setError("");
    setName("");
    const { ok, d } = await send("/api/bank/resolve", { bank_code: bankCode, account_number: acct });
    setBusy(false);
    if (!ok) return setError(d.error ?? "We couldn't find that account.");
    setName(d.account_name);
  }

  async function save() {
    setBusy(true);
    setError("");
    const bank = banks?.find((b) => b.code === bankCode);
    const { ok, d } = await send("/api/bank", { bank_code: bankCode, bank_name: bank?.name, account_number: acct });
    setBusy(false);
    if (!ok) return setError(d.error ?? "Couldn't save the account.");
    setMerchant(d.merchant);
    setEditing(false);
    setDone(d.paid_out ? `Saved. ${d.paid_out} waiting payment${d.paid_out > 1 ? "s are" : " is"} on the way.` : "Saved.");
  }

  return (
    <div id="bank">
      <Card title="Bank account" info="Customers pay in crypto; it's converted to naira and sent here.">
        <div className="p-6 space-y-5">
          {demo && !merchant?.partner_recipient_id ? (
            <div className="flex items-center gap-4">
              <Thiing name="bank" size={56} />
              <div className="space-y-1">
                <div className="text-[15px]">This is the demo store, so no bank account is linked.</div>
                <p className="text-[13px] text-faint">Naira from its payments is held by our conversion partner and isn’t sent to a bank. Bank details can’t be added in the demo account.</p>
              </div>
            </div>
          ) : !editing && merchant?.partner_recipient_id ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[15px]">{merchant.bank_account_name}</div>
                <div className="text-[13px] text-faint">
                  {merchant.bank_name} · ending {merchant.bank_account_last4}
                </div>
                {done && <div className="text-[13px] text-green">{done}</div>}
              </div>
              {demo ? (
                <span className="text-[13px] text-faint">Can’t be changed in the demo account</span>
              ) : (
                <button className={button.ghost} onClick={() => setEditing(true)}>
                  Change
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="text-[14px] text-faint">Add the account your naira should go to. Payments you take before this wait here and go out once it’s added.</p>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block space-y-2">
                  <span className="text-[15px] text-muted">Bank</span>
                  <select
                    className={field}
                    value={bankCode}
                    onChange={(e) => {
                      setBankCode(e.target.value);
                      setName("");
                    }}
                  >
                    <option value="">{banks === null ? "Loading banks…" : "Choose your bank"}</option>
                    {(banks ?? []).map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-2">
                  <span className="text-[15px] text-muted">Account number</span>
                  <input
                    className={field}
                    inputMode="numeric"
                    value={acct}
                    onChange={(e) => {
                      setAcct(e.target.value.replace(/\D/g, "").slice(0, 10));
                      setName("");
                    }}
                    placeholder="0123456789"
                  />
                </label>
              </div>
              {name && (
                <p className="text-[15px] flash">
                  Account name: <span className="text-green">{name}</span>
                </p>
              )}
              {error && <p className="text-[14px] text-red flash">{error}</p>}
              <div className="flex flex-wrap gap-2">
                {name ? (
                  <button disabled={busy} onClick={save} className={button.primary}>
                    {busy ? <Busy>Saving…</Busy> : "This is my account, save it"}
                  </button>
                ) : (
                  <button disabled={busy || !bankCode || acct.length !== 10} onClick={check} className={button.primary}>
                    {busy ? <Busy>Checking…</Busy> : "Check account"}
                  </button>
                )}
                {merchant?.partner_recipient_id && (
                  <button className={button.ghost} onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
