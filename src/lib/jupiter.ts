import "server-only";
import { USDC_MINT } from "./solana";

const JUP = process.env.JUPITER_API_URL || "https://lite-api.jup.ag/swap/v1";
export const SLIPPAGE_BPS = 50;

export type JupiterQuote = {
  inputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string; // for ExactOut: the most the buyer can be charged
  swapMode: "ExactOut";
  slippageBps: number;
  priceImpactPct: string;
  routePlan: { swapInfo: { label: string } }[];
};

/** A route that delivers exactly `usdcRaw` (6 decimals) of USDC, or null if none exists. */
export async function getJupiterExactOut(inputMint: string, usdcRaw: number): Promise<JupiterQuote | null> {
  // Prefer compact routes (room for the seller's USDC account and the memo), then any route.
  for (const maxAccounts of ["48", "64", ""]) {
    const q = await exactOut(inputMint, usdcRaw, maxAccounts);
    if (q) return q;
  }
  return null;
}

async function exactOut(inputMint: string, usdcRaw: number, maxAccounts: string): Promise<JupiterQuote | null> {
  const q = new URLSearchParams({
    inputMint,
    outputMint: USDC_MINT,
    amount: String(usdcRaw),
    swapMode: "ExactOut",
    slippageBps: String(SLIPPAGE_BPS),
  });
  if (maxAccounts) q.set("maxAccounts", maxAccounts);
  const res = await fetch(`${JUP}/quote?${q}`, { cache: "no-store" });
  if (res.status === 400 || res.status === 404) return null;
  if (!res.ok) throw new Error(`Jupiter ${res.status}`);
  const d = (await res.json()) as JupiterQuote & { error?: string };
  return d.error ? null : d;
}

export type JupiterIx = {
  programId: string;
  accounts: { pubkey: string; isSigner: boolean; isWritable: boolean }[];
  data: string;
};

export type JupiterSwapIxs = {
  computeBudgetInstructions: JupiterIx[];
  setupInstructions: JupiterIx[];
  swapInstruction: JupiterIx;
  cleanupInstruction: JupiterIx | null;
  addressLookupTableAddresses: string[];
};

/** Swap instructions that deliver the USDC straight into the seller's account. */
export async function getJupiterSwapInstructions(
  quote: JupiterQuote,
  userPublicKey: string,
  destinationTokenAccount: string,
): Promise<JupiterSwapIxs> {
  const res = await fetch(`${JUP}/swap-instructions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({
      quoteResponse: quote,
      userPublicKey,
      destinationTokenAccount,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 200_000, priorityLevel: "medium" } },
    }),
  });
  const d = (await res.json()) as JupiterSwapIxs & { error?: string };
  if (!res.ok || d.error) throw new Error(`Jupiter couldn't build the swap${d.error ? `: ${d.error}` : ""}`);
  return d;
}
