# Checkout

Payment links priced in naira, paid with any Solana token. A Nigerian seller types a price in naira, picks an optional markup, and shares a link. The buyer opens it, connects a wallet and pays with whatever they hold: SOL, USDC, BONK or any token with a real market. The seller always receives the exact USDC for the naira price at Coingecko's rate, and the rate used is written onchain with the payment, so either side can prove what was agreed.

Built for the Coingecko x Superteam "Long Tail" hackathon, Consumer Apps track.

> Data by Coingecko API

## Why

Nigerian sellers price in naira, but more and more of their customers hold crypto. Today a sale means agreeing a rate over chat, the buyer swapping somewhere else, sending USDC, and both sides screenshotting the rate in case of an argument. Rates move fast, and the long tail of tokens people actually hold can't be spent without a detour.

Checkout does it in one step. The seller never touches a rate or a swap. The buyer pays from the wallet they already have. The receipt settles any dispute because the rate is on the chain, not in a screenshot.

## What it does

- **Naira payment links.** The seller enters a title, a naira price and their Solana wallet. An optional markup (0 to 25%, the seller sets whether to use one and how much) covers rate risk or fees. The link is signed, so nobody can change the price or the wallet in it.
- **A held rate.** When the buyer opens the link, the naira price is turned into USDC at Coingecko's official rate plus the markup. That quote is signed and held for 10 minutes, so the price doesn't jump while they pay.
- **Pay with any token.** The checkout reads the buyer's wallet, prices every token in naira with Coingecko, and lists those that can cover the payment. Tokens with no market or too little liquidity to swap safely are hidden, with the reason.
- **One transaction.** Paying with anything but USDC swaps through Jupiter in exact-out mode, straight into the seller's USDC account. The swap, the transfer and the receipt memo are one transaction, signed once.
- **Onchain receipts.** Every payment carries a memo with the naira price, the USDC amount, the rate and its time, and the markup. A receipt page rebuilds it from the transaction alone and checks the USDC received matches the memo.
- **Seller payments.** A seller's page lists every checkout payment to their wallet, read from the chain, with what it was worth in naira when paid and what it's worth today, over a 90-day chart of the naira rate.
- **A face for every wallet.** Each address gets its own mosaic tile drawn from its bytes, so buyers and sellers can tell wallets apart at a glance.

## Screenshots

| | |
|---|---|
| ![New link: naira price, markup and what the buyer sees](docs/screenshots/new-link.jpg) | ![Checkout: the held rate and the buyer's tokens priced in naira](docs/screenshots/checkout.jpg) |
| ![Seller payments read from Solana, with the 90-day naira rate](docs/screenshots/payments.jpg) | ![Receipt rebuilt from the transaction memo](docs/screenshots/receipt.jpg) |

## How Coingecko API is used

Coingecko sets every price in the app: the rate the seller is paid at, the naira value of the buyer's tokens, and the history on the seller's page. It uses the Coingecko Pro API ([src/lib/coingecko.ts](src/lib/coingecko.ts)):

| Endpoint | What it gives the app |
|---|---|
| `/simple/price?ids=usd-coin&vs_currencies=ngn` | The official naira price of USDC, the rate every quote is built on |
| `/onchain/networks/solana/tokens/multi/{addresses}` | For every token in the buyer's wallet, up to 30 per call: USD price, pool reserve, 24h volume, name, symbol, image and decimals |
| `/coins/usd-coin/market_chart?vs_currency=ngn&days=90` | The naira rate over time, drawn on the seller's payments page |

**Long-tail tokens, safely.** The onchain data decides which tokens may pay. A token is hidden if its pools hold under $10k, it traded under $1k in 24 hours, or its reserve is less than 20 times the payment, because a swap that size would move the price too far ([src/lib/checkout.ts](src/lib/checkout.ts)). Before paying, the buyer sees how far Jupiter's route is from the Coingecko price, in green when it's close and red when it's over 3%.

The rate's time is shown on every quote, written into the receipt, and every page ends with "Data by Coingecko API".

## How Solana is used

- **Wallets.** Any Solana wallet that supports Wallet Standard (Phantom, Solflare, Backpack and others) through the wallet adapter. The buyer's tokens are read with `getParsedTokenAccountsByOwner` ([src/lib/solana.ts](src/lib/solana.ts)).
- **Swaps into exact USDC.** For a non-USDC token, the server asks Jupiter for an exact-out quote (0.5% slippage) and its swap instructions, with the seller's USDC account as the destination ([src/lib/jupiter.ts](src/lib/jupiter.ts)). The seller receives exactly the quoted USDC; any price movement falls on the buyer's side, capped by the "at most" figure shown before paying.
- **One v0 transaction** ([src/lib/payment.ts](src/lib/payment.ts)): a compute budget, creating the seller's USDC account if needed (the buyer pays its rent), the swap or a `transferChecked` of USDC, then the receipt memo. Address lookup tables keep swaps under the 1,232-byte limit.
- **The receipt memo.** Written with the SPL Memo program in the same transaction, so a payment and its terms can't be separated:
  ```
  naira-checkout:v1 {"l":"f3a9c2…","ngn":14000,"usdc":10.537191,"r":1355.2,"t":1796757960,"m":2,"in":"USDC"}
  ```
  `l` is the link's id, `ngn` the price, `usdc` what the seller gets, `r` the naira rate and `t` its time, `m` the markup percent and `in` the token paid with (its mint, or USDC).
- **No database.** Receipts are read back from the transaction ([src/lib/receipt.ts](src/lib/receipt.ts)). A seller's history comes from `getSignaturesForAddress` on their USDC account, keeping only transactions with a checkout memo. Links live in the URL; the "Your links" list is kept on the seller's device only.

## How it works

```
Seller: naira price + markup + wallet ──► signed link
                                              │
Buyer opens link ──► Coingecko NGN rate ──► signed quote, held 10 minutes
                                              │
Buyer connects wallet ──► Coingecko onchain prices ──► tokens that can pay, in naira
                                              │
Buyer picks a token ──► Jupiter exact-out route ──► one transaction:
                         swap → seller's USDC account + memo with the rate
                                              │
                         signed in the wallet ──► confirmed ──► receipt page, seller's payments
```

The server never holds funds or keys. It builds the transaction; the buyer's wallet signs and sends it. Edited links, edited quotes and quotes older than 10 minutes are refused.

## Run it

Needs Node 20 or newer.

```bash
git clone <this repo> && cd naira-checkout
npm install
cp .env.example .env   # then fill in the keys
npm run dev
```

| Variable | Where to get it |
|---|---|
| `COINGECKO_API_KEY` | A Coingecko Pro API key (the onchain endpoints are needed) |
| `LINK_SECRET` | Any long random string; it signs links and quotes. Changing it breaks existing links |
| `SOLANA_RPC_URL` | Optional; mainnet's public RPC is used by default. A private RPC is better for real use |
| `USDC_MINT` | Optional; only to test on devnet with your own test USDC mint |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Optional; the RPC the buyer's wallet sends through |

Open [localhost:3000](http://localhost:3000), create a link, and open it in a browser with a Solana wallet.

### Testing on devnet

Mainnet is the default. To try full payments without real money, point the app at devnet with a USDC-like test mint (Jupiter has no devnet routes, so only USDC payments work there):

```bash
SOLANA_RPC_URL=https://api.devnet.solana.com \
NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com \
USDC_MINT=<your devnet test mint> npm run dev
```

Receipt and explorer links switch to devnet on their own. Two devnet test payments to seller [DJjd…2QBd](https://solscan.io/account/DJjdx63jLpR4br1kkkAPHanLJZFWvYdCB9cw4VUN2QBd?cluster=devnet) are in the screenshots above.

### Deploy

It's a standard Next.js app and runs on Vercel as is. Import the repo, add `COINGECKO_API_KEY` and `LINK_SECRET` as environment variables, and deploy. For real traffic, set `SOLANA_RPC_URL` and `NEXT_PUBLIC_SOLANA_RPC_URL` to a private mainnet RPC; the public one rate-limits.

## Project layout

| File | Purpose |
|---|---|
| [src/lib/coingecko.ts](src/lib/coingecko.ts) | Coingecko client: naira rate, onchain token data, rate history |
| [src/lib/quote.ts](src/lib/quote.ts) | Naira to USDC with markup, and number formatting |
| [src/lib/link.ts](src/lib/link.ts) | Signed payment links |
| [src/lib/checkout.ts](src/lib/checkout.ts) | Signed quotes, and which of the buyer's tokens can pay |
| [src/lib/jupiter.ts](src/lib/jupiter.ts) | Exact-out quotes and swap instructions |
| [src/lib/payment.ts](src/lib/payment.ts) | Builds the payment transaction and its memo |
| [src/lib/receipt.ts](src/lib/receipt.ts) | Reads receipts and a seller's payments from the chain |
| [src/app/api/](src/app/api/) | Rate, link, quote, options, route, build and receipt endpoints |
| [src/app/pay/[token]/](src/app/pay/[token]/) | The buyer's checkout |
| [src/app/r/[sig]/](src/app/r/[sig]/) | The public receipt |
| [src/app/payments/](src/app/payments/) | The seller's payments |
| [src/components/wallet-avatar.tsx](src/components/wallet-avatar.tsx) | The mosaic wallet picture |

## Not financial advice

Checkout converts at the rate Coingecko reports. It doesn't advise on what to hold or spend, and prices can move while a payment confirms.

Data by Coingecko API
