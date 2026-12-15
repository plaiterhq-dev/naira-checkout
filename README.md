# Checkout

Crypto payments for Nigerian merchants, paid out in naira. A merchant prices in naira (or dollars, pounds, euros or rand) and shares a payment link, a storefront, or a checkout started from their own site through the API. The buyer pays in USDC, USDT or SOL on Solana to a temporary deposit address with a countdown. The coins are converted to naira by [Busha](https://busha.io) and sent to the merchant's bank. The merchant never holds crypto.

Built for the Coingecko x Superteam "Long Tail" hackathon, Consumer Apps track.

> Data by Coingecko API

## Try it

- **Live app:** https://crypto-checkout-murex.vercel.app. On the sign-in page, "Open demo" opens a shared merchant account in one click, no sign-up needed. New sign-ups are paused on the live site, since it runs on real payments.
- **Demo storefront:** https://crypto-checkout-murex.vercel.app/s/demo-store
- Payments are real: the live site runs on Busha production and Solana mainnet. The demo account has no bank linked, so the naira from its payments stays in Busha.

## Why

Most Nigerian merchants have never used crypto, and taking it today means wallets, seed phrases, networks and gas fees. Yet many of their customers, at home and abroad, would rather pay in dollar stablecoins. So a seller with customers in London or Houston asks for an international bank transfer, waits days and pays fees on the way, or turns the sale down.

Checkout lets merchants who aren't crypto savvy get paid in crypto without touching it. They sign up with an email and password, add a bank account and share a payment link. The buyer pays on Solana from anywhere, and the merchant gets naira in their bank.

## What it does

- **Sign up with an email and a password.** No wallet needed. Sign-up and sign-in sit on their own page, and a new account lands straight on the dashboard. Sign-ups are paused on the live site (it runs on real payments) and open when you run it locally. Judges use "Open demo" at the top of the sign-in page: it opens a shared merchant account with no sign-up, where bank, store, API key, webhook and product settings are read-only. From the dashboard, the merchant adds the bank account their naira should go to; the name on the account is looked up before it's saved.
- **Three ways to sell.**
  - *Payment links:* a title and a price, shared anywhere.
  - *A storefront:* products with photos at `/s/<handle>`, each with its own buy button.
  - *The API:* a merchant's own website creates a checkout with a secret key, sends the buyer to it, and gets signed webhooks back (`/developers` has the docs).
- **A temporary address per payment.** The buyer picks a coin. The app asks Busha for a quote that sells that coin for the merchant's naira price, then a transfer from that quote, which returns a Solana deposit address and its expiry. The buyer sees the exact amount, the address, a Solana Pay QR code, copy buttons and a countdown. Desktop buyers can also pay in one click from a browser wallet.
- **A fair-rate guard.** Before an address is shown, Busha's rate is compared with Coingecko's market rate. If Busha's rate is more than 3% below Coingecko's, the address is refused. Stablecoins that drift off their $1 peg on Coingecko are paused.
- **Live status.** The page checks every few seconds: waiting, received and converting, then paid. When paid, the buyer gets a receipt and, for API checkouts, is sent back to the merchant's site.
- **Naira to the bank.** Once Busha has converted the coins, the payout to the merchant's bank starts. Payments taken before a bank account is added wait, and go out when it's added.
- **Merchant dashboard.** Every payment with what the buyer sent, the naira received, how the rate compared with Coingecko's, and where the payout stands, over a 90-day chart of the naira price of USDC with each stablecoin payment marked on it.
- **Checkout Assist.** An AI assistant at the bottom right of the dashboard. The merchant asks in their own words: what they made this week, why a payment is held, how to connect their website, or a description for a product. It answers from that merchant's own links, payments, payouts and products (read fresh for each question, never another merchant's) and from Checkout's guides. It reads and drafts, and can't change anything. Buyers get a step-by-step guide at `/help`, linked from every checkout.

## Screenshots

| | |
|---|---|
| ![Storefront: products priced in naira, each with a buy button](docs/screenshots/store.jpg) | ![Checkout: coin picker, live Busha deposit address, Solana Pay QR code and countdown](docs/screenshots/checkout.jpg) |
| ![New link: price, markup, and what the buyer pays in each coin at Coingecko's rate](docs/screenshots/new-link.jpg) | ![Payments: totals, payout status and Coingecko's 90-day naira price of USDC](docs/screenshots/payments.jpg) |
| ![Merchant sign-in: one-click demo account for judges, then email and password](docs/screenshots/sign-in.jpg) | ![Developer docs for the checkout API and webhooks](docs/screenshots/developers.jpg) |

## How Coingecko API is used

Coingecko is the market reference for every payment ([src/lib/coingecko.ts](src/lib/coingecko.ts)):

| Endpoint | What it does in the app |
|---|---|
| `/simple/price?ids=usd-coin,tether,solana&vs_currencies=ngn,usd` | The market rate of each coin in naira (and the merchant's currency). It sets the buyer's estimates, converts dollar, pound, euro and rand prices to naira, is the yardstick for Busha's rate (the 3% guard), and its USD price drives the $1 peg check for USDC and USDT |
| `/coins/markets?vs_currency=usd&ids=…` | Coin logos in the picker |
| `/coins/usd-coin/market_chart?vs_currency=ngn&days=90` | The naira price of USDC over 90 days, drawn on the merchant's payments page with each USDC and USDT payment's conversion rate marked against it |

Every receipt shows the conversion rate next to Coingecko's rate at that moment, every payment row shows how far it was from market, and every page ends with "Data by Coingecko API".

## How Solana is used

- **Payments on Solana.** Buyers pay USDC and USDT (SPL tokens) or SOL on Solana mainnet to the deposit address Busha issues for that payment.
- **Solana Pay QR codes.** The QR on the checkout is a Solana Pay transfer request (`solana:<address>?amount=…&spl-token=…&label=…&message=…`), so Phantom, Solflare and most Solana wallets can scan it and pay the exact amount.
- **Browser-wallet payments.** With Phantom, Solflare or any Wallet Standard wallet, the server builds a `transferChecked` (or SOL transfer) to the deposit address with a memo naming the checkout; the buyer signs it in their wallet ([src/lib/gateway.ts](src/lib/gateway.ts), `buildWalletTx`).
- **Watching the chain.** While a payment is open, the app reads the deposit address's token account with `getSignaturesForAddress` and `getParsedTransaction` to show the coins arriving and to put the Solana transaction on the receipt.

## How it works

```
Merchant: price in NGN/USD/GBP/EUR/ZAR ──► link, store product, or POST /api/v1/checkouts
                                                   │
Buyer opens checkout ──► Coingecko: estimates per coin, peg check
                                                   │
Buyer picks USDC/USDT/SOL ──► Busha quote (coin → merchant's naira) ──► Busha transfer
                                                   │                       └─► deposit address + expiry
                              Busha rate vs Coingecko rate: refused if > 3% worse for the buyer
                                                   │
Buyer sends coins on Solana ──► status checks (Busha transfer + the chain) ──► paid
                                                   │
                       checkout.paid webhook ──► naira payout to the merchant's bank ──► checkout.settled
```

## Run it

Needs Node 20 or newer.

```bash
git clone <this repo> && cd naira-checkout
npm install
cp .env.example .env   # then fill in the keys
npm run dev
```

| Variable | What it's for |
|---|---|
| `COINGECKO_API_KEY` | A Coingecko API key. With a free Demo key, also set `COINGECKO_PLAN=demo` |
| `SESSION_SECRET` | Any long random string; signs merchant sessions |
| `BUSHA_SECRET_KEY` | Busha secret key: quotes, transfers, bank lookups and payouts |
| `BUSHA_PUBLIC_KEY` | Busha public key |
| `BUSHA_PROFILE_ID` | The Busha business profile to act as |
| `BUSHA_BASE_URL` | `https://api.busha.co` for live, `https://api.sandbox.busha.so` for Busha's sandbox |
| `BUSHA_WEBHOOK_SECRET` | Optional; verifies Busha's webhooks at `/api/busha/webhook` |
| `ANTHROPIC_API_KEY` | Powers Checkout Assist; without it the assistant says it isn't available |
| `DATABASE_URL` | Optional; a Postgres URL (Neon). Empty uses a local database in `./.data` |
| `APP_URL` | This app's public address, used in API responses and webhooks |
| `SOLANA_RPC_URL`, `NEXT_PUBLIC_SOLANA_RPC_URL` | Optional; mainnet's public RPC by default |
| `DEMO_MERCHANT_EMAIL`, `DEMO_MERCHANT_NAME` | Optional; turns on "Open demo" for that merchant, read-only. It can't be signed in to with a password, so set its store name and address in the database (`update merchants set name = ..., handle = ... where email = ...`) |
| `SIGNUPS_OPEN` | Optional; `1` lets new accounts be made. Sign-up is open in `next dev` and closed everywhere else without it |
| `CRON_SECRET` | Optional; protects `/api/cron/sweep`, the safety net for missed Busha webhooks |
| `MAX_SPREAD_PCT` | Optional; the most Busha's rate may be below Coingecko's, default 3 |

Open [localhost:3000](http://localhost:3000), create an account with an email and password, add a link, and open it as a buyer.

### Deploy

A standard Next.js app; it runs on Vercel with a Neon Postgres database. Add the variables above, point a Busha webhook at `https://<your domain>/api/busha/webhook`, and set `CRON_SECRET`: `vercel.json` schedules `/api/cron/sweep` daily (Vercel sends `Authorization: Bearer <CRON_SECRET>`). On a paid plan, run it every few minutes instead.

## Project layout

| File | Purpose |
|---|---|
| [src/lib/busha.ts](src/lib/busha.ts) | Busha client: deposit addresses (quote, then transfer), banks, recipients, payouts, webhook signatures |
| [src/lib/gateway.ts](src/lib/gateway.ts) | Checkouts, deposits, the rate guard, status checks, payouts, Solana watching |
| [src/lib/coingecko.ts](src/lib/coingecko.ts) | Coingecko prices, logos and history |
| [src/lib/session.ts](src/lib/session.ts) | Email and password accounts, and sessions |
| [src/lib/apikeys.ts](src/lib/apikeys.ts), [src/lib/webhooks.ts](src/lib/webhooks.ts) | Merchant API keys and signed webhooks |
| [src/components/pay-checkout.tsx](src/components/pay-checkout.tsx) | The buyer's checkout |
| [src/app/api/v1/](src/app/api/v1/) | The merchant API |
| [src/app/developers/](src/app/developers/) | API docs |

## Not financial advice

Checkout converts at the rate Busha quotes, checked against Coingecko's market rate. It doesn't advise on what to hold or spend.

Data by Coingecko API
