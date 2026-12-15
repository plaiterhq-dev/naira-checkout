import { NextResponse, type NextRequest } from "next/server";

/**
 * Refuses changes (POST, PATCH, DELETE…) to the app's own API that come from another website, so a page elsewhere
 * can't sign a visitor in to the demo, sign them out, or act with their session. Server-to-server routes are left
 * alone: the public API (API keys), the partner's webhooks and the scheduled sweep.
 */
export function proxy(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const path = req.nextUrl.pathname;
  if (path.startsWith("/api/v1/") || path.startsWith("/api/partner/") || path.startsWith("/api/cron/")) return;
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  let foreign = site === "cross-site";
  if (!foreign && origin) {
    try {
      foreign = new URL(origin).host !== req.nextUrl.host;
    } catch {
      foreign = true;
    }
  }
  if (foreign) return NextResponse.json({ error: "This request has to come from Checkout itself." }, { status: 403 });
}

export const config = { matcher: "/api/:path*" };
