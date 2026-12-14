import type { Metadata } from "next";
import { DevConsole } from "@/components/dev-console";
import { SellerShell, SignedIn } from "@/components/seller-shell";
import { Dot, TopBar } from "@/components/ui";
import { appOrigin } from "@/lib/gateway";

export const metadata: Metadata = { title: "Developers" };

/** Code samples are set in the app's sans, like everything else. */
function Code({ children }: { children: string }) {
  return (
    <pre className="rounded-xl border border-line bg-card p-4 text-[13px] leading-relaxed text-muted overflow-x-auto whitespace-pre font-[inherit]">
      {children.trim()}
    </pre>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-[18px]">{title}</h2>
      {children}
    </section>
  );
}

const P = ({ children }: { children: React.ReactNode }) => <p className="text-[15px] text-muted leading-relaxed">{children}</p>;

export default function DevelopersPage() {
  const base = appOrigin();
  return (
    <SellerShell active="developers">
      <TopBar>
        <span>Developers</span>
        <Dot />
        <span className="text-muted">Take crypto payments from your own app</span>
      </TopBar>
      <main className="w-full max-w-[764px] mx-auto px-5 pt-16 pb-24 space-y-14">
        <SignedIn standalone={false} note="Sign in to create secret keys and webhooks. The docs below are open to everyone.">
          <DevConsole />
        </SignedIn>

        <Section title="How it works">
          <ol className="space-y-3 text-[15px] text-muted list-decimal pl-5">
            <li>Your server creates a checkout with a price in NGN, USD, GBP, EUR or ZAR.</li>
            <li>
              You send the buyer to the checkout’s url. They pick USDC, USDT or SOL and get a temporary Solana address with a countdown. They
              scan, copy or pay from a browser wallet.
            </li>
            <li>
              When the payment is confirmed we send your webhook a signed checkout.paid event and the buyer returns to your success_url. The
              naira goes to your bank, and checkout.settled follows when it lands.
            </li>
          </ol>
        </Section>

        <Section title="Create a checkout">
          <P>Authenticate with your secret key. Keep it on your server.</P>
          <Code>{`
curl ${base}/api/v1/checkouts \\
  -H "Authorization: Bearer sk_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 25000,
    "currency": "NGN",
    "title": "Order #1042",
    "client_reference": "order_1042",
    "success_url": "https://yourshop.com/thanks",
    "metadata": { "cart_id": "c_88" }
  }'
`}</Code>
          <P>Only amount and title are required. currency defaults to your store’s currency, markup_pct to your store’s markup.</P>
          <Code>{`
{
  "object": "checkout",
  "id": "chk_45b88869288df327564b1767",
  "url": "${base}/c/chk_45b88869288df327564b1767",
  "status": "open",
  "title": "Order #1042",
  "amount": 25000,
  "currency": "NGN",
  "markup_pct": 0,
  "total": 25000,
  "client_reference": "order_1042",
  "success_url": "https://yourshop.com/thanks",
  "metadata": { "cart_id": "c_88" },
  "payment": null,
  "created_at": "2026-12-10T12:00:00.000Z",
  "paid_at": null
}
`}</Code>
        </Section>

        <Section title="Check a checkout">
          <P>Fetching a checkout checks Solana first, so you never get a stale open status. List yours with filters, newest first.</P>
          <Code>{`
GET /api/v1/checkouts/chk_45b88869288df327564b1767
GET /api/v1/checkouts?status=paid&limit=20
GET /api/v1/checkouts?client_reference=order_1042
`}</Code>
          <P>Once paid, payment holds the coin, the amount, the naira you receive, the conversion rate next to Coingecko’s market rate, and the Solana transaction:</P>
          <Code>{`
"status": "paid",
"payment": {
  "asset": "USDC",
  "amount": 18.4,
  "naira": 25000,
  "rate_ngn": 1358.7,
  "coingecko_rate_ngn": 1364.72,
  "signature": "4va8jeZ9fyKH...",
  "payer": "2QMyb9kE..."
}
`}</Code>
        </Section>

        <Section title="Webhooks">
          <P>
            Add an endpoint above. When a checkout is paid we POST a checkout.paid event to it, and checkout.settled when the naira reaches your bank, retrying twice if your server doesn’t answer 2xx. Use
            Send a test event to try it.
          </P>
          <Code>{`
POST https://yourshop.com/webhooks/checkout
Checkout-Signature: t=1796860000,v1=5f2c...

{
  "id": "evt_...",
  "type": "checkout.paid",
  "created": 1796860000,
  "data": { "object": { "object": "checkout", "id": "chk_...", "status": "paid", ... } }
}
`}</Code>
          <P>Verify every event: recompute the HMAC of the timestamp and raw body with your signing secret, and reject events older than five minutes.</P>
          <Code>{`
import { createHmac, timingSafeEqual } from "node:crypto";

export function verify(rawBody, header, secret) {
  const [, t, v1] = /^t=(\\d+),v1=([0-9a-f]+)$/.exec(header ?? "") ?? [];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const want = createHmac("sha256", secret).update(\`\${t}.\${rawBody}\`).digest("hex");
  return v1.length === want.length && timingSafeEqual(Buffer.from(v1), Buffer.from(want));
}
`}</Code>
        </Section>

        <Section title="Errors">
          <P>Errors return a status code and a JSON body you can show or log.</P>
          <Code>{`
401  { "error": { "code": "invalid_key", "message": "This key doesn't exist or was revoked." } }
400  { "error": { "code": "invalid_amount", "message": "amount must be a number above 0." } }
404  { "error": { "code": "not_found", "message": "No checkout with that id on your account." } }
`}</Code>
        </Section>

        <Section title="How payments are checked">
          <P>
            Each coin choice gets its own deposit address from Busha, our conversion partner, valid for a few minutes. Before showing it we compare
            Busha’s rate with Coingecko’s market rate and refuse it if the buyer would pay more than 3% over market. Stablecoins that drift off
            $1 on Coingecko are paused. We watch the address on Solana to show the payment arriving, and mark it paid when Busha confirms it.
          </P>
        </Section>
      </main>
    </SellerShell>
  );
}
