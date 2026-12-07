import { getSolanaTokenInfo } from "@/lib/coingecko";
import { verifyQuote, type Quote } from "@/lib/checkout";
import { getJupiterExactOut, SLIPPAGE_BPS } from "@/lib/jupiter";
import { USDC_MINT } from "@/lib/solana";

/**
 * How much of `inputMint` the buyer spends so the seller gets exactly the held USDC total,
 * checked against the Coingecko price so a bad route is visible.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { link?: string; quote?: Quote; inputMint?: string };
  if (!body.quote) return Response.json({ error: "Missing quote." }, { status: 400 });
  const terms = verifyQuote(body.link ?? "", body.quote);
  if (typeof terms === "string") return Response.json({ error: terms }, { status: 400 });
  const { totalUsdc } = body.quote;
  const inputMint = body.inputMint ?? "";

  if (inputMint === USDC_MINT) {
    return Response.json({ direct: true, inAmount: totalUsdc, maxInAmount: totalUsdc, vsCoingeckoPct: 0, route: [] });
  }
  try {
    const [jup, info] = await Promise.all([
      getJupiterExactOut(inputMint, Math.round(totalUsdc * 1e6)),
      getSolanaTokenInfo([inputMint]),
    ]);
    if (!jup) return Response.json({ error: "No swap route pays an exact USDC amount from this token." }, { status: 404 });
    const t = info[inputMint];
    const inAmount = Number(jup.inAmount) / 10 ** (t?.decimals ?? 0);
    const maxInAmount = Number(jup.otherAmountThreshold) / 10 ** (t?.decimals ?? 0);
    // Positive = the route costs more than the Coingecko market value.
    const vsCoingeckoPct = t ? ((inAmount * t.usd - totalUsdc) / totalUsdc) * 100 : null;
    return Response.json({
      direct: false,
      inAmount,
      maxInAmount,
      slippageBps: SLIPPAGE_BPS,
      priceImpactPct: Number(jup.priceImpactPct) * 100,
      vsCoingeckoPct,
      route: [...new Set(jup.routePlan.map((s) => s.swapInfo.label))],
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
