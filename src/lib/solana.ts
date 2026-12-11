import "server-only";
import { Connection } from "@solana/web3.js";

/** Mainnet USDC. Override with USDC_MINT (and SOLANA_RPC_URL) to test on devnet with a test token. */
export const USDC_MINT = process.env.USDC_MINT || "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** Mainnet USDT. Override with USDT_MINT to test on devnet. */
export const USDT_MINT = process.env.USDT_MINT || "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";
/** A Solana connection that gives up after 4 seconds and never retries silently when the server is busy. */
export const connection = () =>
  new Connection(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", {
    commitment: "confirmed",
    disableRetryOnRateLimit: true,
    fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(4000) }),
  });

/** Solscan link for a transaction or account, on devnet when the app runs there. */
export function explorerUrl(kind: "tx" | "account", id: string) {
  const devnet = (process.env.SOLANA_RPC_URL ?? "").includes("devnet");
  return `https://solscan.io/${kind}/${id}${devnet ? "?cluster=devnet" : ""}`;
}
