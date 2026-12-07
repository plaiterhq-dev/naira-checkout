import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import { clampMarkup, type Markup } from "./quote";

/**
 * A payment link is the seller's terms, signed so a buyer can't edit the price
 * or the markup in the URL. No database needed.
 */
export type LinkTerms = {
  v: 1;
  seller: string; // Solana address that receives USDC
  title: string;
  priceNgn: number;
  markup: Markup;
  createdAt: number; // unix seconds
};

const b64u = (b: Buffer) => b.toString("base64url");

export function sign(payload: string) {
  const secret = process.env.LINK_SECRET;
  if (!secret) throw new Error("LINK_SECRET is missing from .env");
  return createHmac("sha256", secret).update(payload).digest();
}

export function validateTerms(input: {
  seller: unknown;
  title: unknown;
  priceNgn: unknown;
  markup?: { enabled?: unknown; pct?: unknown };
}): LinkTerms | string {
  const seller = String(input.seller ?? "").trim();
  try {
    if (!PublicKey.isOnCurve(new PublicKey(seller).toBytes())) return "That wallet address can't receive payments.";
  } catch {
    return "That isn't a Solana wallet address.";
  }
  const title = String(input.title ?? "").trim().slice(0, 80);
  if (!title) return "Add what the buyer is paying for.";
  const priceNgn = Math.round(Number(input.priceNgn) * 100) / 100;
  if (!Number.isFinite(priceNgn) || priceNgn < 100) return "The price must be at least ₦100.";
  if (priceNgn > 50_000_000) return "The price can be at most ₦50,000,000.";
  const markup = clampMarkup({
    enabled: input.markup?.enabled === true,
    pct: Number(input.markup?.pct ?? 0),
  });
  return { v: 1, seller, title, priceNgn, markup, createdAt: Math.floor(Date.now() / 1000) };
}

export function encodeLink(terms: LinkTerms): string {
  const payload = b64u(Buffer.from(JSON.stringify(terms)));
  return `${payload}.${b64u(sign(payload))}`;
}

export function decodeLink(token: string): LinkTerms | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const want = sign(payload);
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const terms = JSON.parse(Buffer.from(payload, "base64url").toString()) as LinkTerms;
    return terms.v === 1 ? terms : null;
  } catch {
    return null;
  }
}
