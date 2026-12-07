import "server-only";
import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";

/** Mainnet USDC. Override with USDC_MINT (and SOLANA_RPC_URL) to test on devnet with a test token. */
export const USDC_MINT = process.env.USDC_MINT || "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const WSOL_MINT = "So11111111111111111111111111111111111111112";
/** SOL kept back for fees and new token accounts. */
export const SOL_RESERVE = 0.01;
/** Most token accounts we price for one wallet (Coingecko takes 30 per call). */
const MAX_TOKENS = 150;

export const connection = () =>
  new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", "confirmed");

export type Holding = { mint: string; amount: number; decimals: number; native?: boolean };

/** What a wallet holds: native SOL (as the wrapped SOL mint) plus every non-empty token account. */
export async function getHoldings(owner: string): Promise<Holding[]> {
  const pk = new PublicKey(owner);
  const c = connection();
  const [lamports, legacy, t22] = await Promise.all([
    c.getBalance(pk),
    c.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_PROGRAM_ID }),
    c.getParsedTokenAccountsByOwner(pk, { programId: TOKEN_2022_PROGRAM_ID }),
  ]);

  const byMint = new Map<string, Holding>();
  for (const acc of [...legacy.value, ...t22.value]) {
    const info = acc.account.data.parsed.info as {
      mint: string;
      tokenAmount: { uiAmount: number | null; decimals: number };
    };
    const amount = info.tokenAmount.uiAmount ?? 0;
    if (amount <= 0) continue;
    const prev = byMint.get(info.mint);
    byMint.set(info.mint, { mint: info.mint, decimals: info.tokenAmount.decimals, amount: (prev?.amount ?? 0) + amount });
  }

  const sol = Math.max(0, lamports / LAMPORTS_PER_SOL - SOL_RESERVE);
  // Wrapped SOL in a token account and native SOL are both "SOL" to the buyer; Jupiter can wrap native.
  byMint.delete(WSOL_MINT);
  const holdings: Holding[] = [{ mint: WSOL_MINT, amount: sol, decimals: 9, native: true }, ...byMint.values()];
  return holdings.slice(0, MAX_TOKENS + 1);
}

/** Solscan link for a transaction or account, on devnet when the app runs there. */
export function explorerUrl(kind: "tx" | "account", id: string) {
  const devnet = (process.env.SOLANA_RPC_URL ?? "").includes("devnet");
  return `https://solscan.io/${kind}/${id}${devnet ? "?cluster=devnet" : ""}`;
}
