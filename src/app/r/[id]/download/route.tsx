import { ImageResponse } from "next/og";
import { CURRENCIES, formatAsset, formatPayable } from "@/lib/currencies";
import { confirmedLabel, feeLabel, payoutLabel, readReceipt } from "@/lib/receipt";

const n = (v: number, d = 2) => new Intl.NumberFormat("en-NG", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);

/** A font from Google Fonts as TrueType, cut down to the characters used. Null if it can't be fetched. */
async function googleFont(family: string, text: string) {
  try {
    const res = await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const url = (await res.text()).match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const file = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return file.ok ? await file.arrayBuffer() : null;
  } catch {
    return null;
  }
}

/** The receipt as a PNG to keep: the same figures as /r/[id], with addresses in full. */
export async function GET(req: Request, ctx: RouteContext<"/r/[id]/download">) {
  const { id } = await ctx.params;
  const r = /^chk_[0-9a-f]{24}$/.test(id) ? await readReceipt(id).catch(() => null) : null;
  if (!r) return new Response("No paid checkout here.", { status: 404, headers: { "cache-control": "no-store" } });

  const { checkout: c, deposit: d, chain } = r;
  const total = c.amount * (1 + c.markupPct / 100);
  const spread = ((d.rateNgn - d.marketRateNgn) / d.marketRateNgn) * 100;
  const when = new Date(c.paidAt!).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" });
  const sym = CURRENCIES[c.currency].symbol;
  const link = `${new URL(req.url).origin}/r/${c.id}`;

  // [label, currency sign, figure, line under it], laid out like the receipt page.
  const figures: [string, string, string, string][] = [
    ["Price", sym, n(total, total % 1 ? 2 : 0), c.markupPct > 0 ? `+${c.markupPct}% markup` : ""],
    ["Buyer sent", "", formatPayable(d.amount, d.asset).replace(` ${d.asset}`, ""), `${d.asset} on Solana`],
    ["Rate", "₦", n(d.rateNgn), `${spread >= 0 ? "+" : ""}${n(spread, 1)}% vs market`],
    ["Merchant gets", "₦", n(d.amountNgn, 0), payoutLabel(r)],
  ];
  const full = chain ? chain.received + 1e-9 >= d.amount : false;
  const rows: [string, string][] = [
    ["Paid to", r.merchantName ?? "Merchant"],
    ...(chain ? ([["From", chain.payer]] as [string, string][]) : []),
    ["Deposit address", d.address],
    ["Checked on Solana", !chain ? "Confirmed by the payment service" : full ? `${formatAsset(chain.received, d.asset)} arrived` : `Only ${formatAsset(chain.received, d.asset)} arrived in this transaction`],
    ...(chain && confirmedLabel(chain) ? ([["Confirmed on Solana", confirmedLabel(chain)!]] as [string, string][]) : []),
    ...(chain && feeLabel(chain) ? ([["Network fee", `${feeLabel(chain)}, paid by the sender`]] as [string, string][]) : []),
    ...(c.signature ? ([["Transaction", c.signature]] as [string, string][]) : []),
    ["Receipt", link],
  ];

  const text = [when, c.title, "Checkout Receipt Paid Lagos time Converted to naira by our conversion partner. shown for comparison. Check the transfer on any Solana explorer. Market rate from Coingecko: per", ...figures.flat(), ...rows.flat(), "0123456789.,+-%₦$€£’·AIOabcdefghijklmnopqrstuvwxyz "].join(" ");
  const [inter, serif] = await Promise.all([googleFont("Inter", text), googleFont("Instrument+Serif", figures.map((f) => f[2]).join(""))]);
  const fonts = [
    ...(inter ? [{ name: "Inter", data: inter, weight: 400 as const }] : []),
    ...(serif ? [{ name: "Serif", data: serif, weight: 400 as const }] : []),
  ];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#1d1c1a", color: "#e7e6e4", fontFamily: "Inter", padding: 64 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 999, backgroundImage: "radial-gradient(circle at 35% 30%, #ff9a3d, #e8590c 55%, #7a2100)" }} />
            <span>Checkout</span>
            <span style={{ color: "#706d66" }}>·</span>
            <span style={{ color: "#aca9a3" }}>Receipt</span>
          </div>
          <span style={{ color: "#706d66", fontSize: 20 }}>Data by Coingecko API</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 56, gap: 10 }}>
          <div style={{ display: "flex", fontSize: 22, color: "#706d66" }}>
            {when}, Lagos time<span style={{ color: "#706d66", margin: "0 10px" }}>·</span>
            <span style={{ color: "#16b17f" }}>Paid</span>
          </div>
          <div style={{ fontSize: 40, lineHeight: 1.2 }}>{c.title}</div>
        </div>

        <div style={{ display: "flex", marginTop: 40, borderRadius: 24, border: "1px solid rgba(255,255,255,0.08)", background: "#201f1d" }}>
          {figures.map(([label, sign, value, sub], i) => (
            <div key={label} style={{ flex: 1, display: "flex", flexDirection: "column", padding: 28, borderLeft: i ? "1px solid rgba(255,255,255,0.08)" : "none" }}>
              <span style={{ fontSize: 20, color: "#aca9a3" }}>{label}</span>
              <div style={{ display: "flex", alignItems: "flex-start", marginTop: 28 }}>
                {sign ? <span style={{ fontSize: 22, marginTop: 4, marginRight: 4, color: "#e7e6e4" }}>{sign}</span> : null}
                <span style={{ fontFamily: "Serif", fontSize: 58, lineHeight: 1 }}>{value}</span>
              </div>
              <span style={{ fontSize: 17, color: "#706d66", marginTop: 14 }}>{sub}</span>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "center", marginTop: 18, fontSize: 17, color: "#706d66" }}>
          Market rate from Coingecko: ₦{n(d.marketRateNgn)} per {d.asset}
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 32, borderRadius: 24, border: "1px solid rgba(255,255,255,0.08)", background: "#201f1d" }}>
          {rows.map(([label, value], i) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 32, padding: "22px 28px", borderTop: i ? "1px solid rgba(255,255,255,0.08)" : "none", fontSize: 20 }}>
              <span style={{ color: "#aca9a3", flexShrink: 0 }}>{label}</span>
              <span style={{ textAlign: "right", wordBreak: "break-all", fontSize: value.length > 50 ? 16 : 20, color: label === "Checked on Solana" && chain ? (full ? "#16b17f" : "#e5484d") : "#e7e6e4" }}>{value}</span>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", marginTop: "auto", fontSize: 17, color: "#706d66" }}>
          Converted to naira by our conversion partner. Coingecko’s market rate is shown for comparison.{c.signature ? " Check the transfer on any Solana explorer." : ""}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 680 + 70 * rows.length,
      fonts: fonts.length ? fonts : undefined,
      headers: {
        "content-disposition": `attachment; filename="receipt-${c.id}.png"`,
        "cache-control": "no-store",
      },
    },
  );
}
