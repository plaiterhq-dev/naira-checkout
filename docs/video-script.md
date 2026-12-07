# Demo video script

About 2 minutes 40 seconds. Screen recording with voice-over, at 1440 × 900. Speak plainly; let each screen sit for a beat before talking over it.

Before recording:
- Have the seller wallet's payments page loaded once, so the chart is cached.
- Use a browser profile with a funded wallet (mainnet with a small amount, or devnet with the test USDC mint).
- Hide the Next.js dev badge, or record against `npm run build && npm start`.
- No funds? In development, add `?demo=paid` to a checkout link: it plays the paid moment (the "Sending" pill, the glow, the receipt) with a past devnet payment. Use it for the paid moment only; say on screen that it's a replay.

---

## 1. The problem · 0:00 to 0:20

**Screen:** the new-link page, empty.

> In Nigeria, sellers price in naira. More and more buyers hold crypto. Today that sale means arguing about the rate in a chat, swapping somewhere else, sending USDC, and screenshotting the rate in case anyone disputes it. Checkout turns all of that into one link.

## 2. The seller makes a link · 0:20 to 0:50

**Screen:** type a title ("Ankara two-piece"), price ₦14,000, paste the wallet. Turn the markup on, drag it to 2%.

> The seller types a price in naira and their Solana wallet. They can add a markup to cover rate risk; they decide whether to and how much. Right away they see what the buyer will pay: the USDC amount at Coingecko's live naira rate.

**Screen:** click "Create link", copy it.

> The link is signed, so nobody can change the price or the wallet in it.

## 3. The buyer pays with what they hold · 0:50 to 1:40

**Screen:** open the link in another window. Point at the rate and the 10-minute timer.

> The buyer sees the price in naira and in USDC. The rate is held for 10 minutes, so it doesn't move while they pay.

**Screen:** connect the wallet. The token list loads.

> Checkout reads their wallet and prices every token in naira using Coingecko's onchain data. SOL, USDC, BONK, anything with a real market. Tokens that are too thin to swap safely are hidden, and it says why.

**Screen:** pick SOL. Point at "You spend", "At most" and the Coingecko comparison.

> They pick SOL. Jupiter finds a route, and we compare it to the Coingecko price, so the buyer knows they're not overpaying.

**Screen:** click Pay, approve in the wallet. The "Sending 10.54 USDC" pill appears; when Solana confirms, a glow sweeps across, the checkout turns into the receipt and the pill turns to "Sent".

> One signature. The swap, the payment and the receipt are one Solana transaction. The seller gets exactly 10.54 USDC, no matter which token was used.

## 4. The receipt · 1:40 to 2:05

**Screen:** open the receipt page.

> The receipt isn't a screenshot. The naira price, the rate and its time, and the markup are written onchain in the payment's memo. This page rebuilds it from the transaction alone and checks the amount matches.

**Screen:** click "View on Solscan", show the memo briefly, come back.

## 5. The seller's view · 2:05 to 2:30

**Screen:** the payments page. Hover a green dot on the chart.

> The seller's page reads every payment to their wallet straight from Solana, with no database. It shows what each was worth in naira when it was paid, and what it's worth today, over 90 days of Coingecko's naira rate.

## 6. Close · 2:30 to 2:40

**Screen:** back to the new-link page, logo in view.

> Checkout: price in naira, get paid in USDC, from any Solana token. Data by Coingecko API.

---

## Shot list

| Shot | Page | Needs |
|---|---|---|
| Empty form, filled form, link created | `/` | Seller wallet address |
| Checkout before and after connecting | `/pay/<token>` | Buyer wallet with SOL and USDC |
| Paying and confirming | `/pay/<token>` | Wallet approval on screen |
| Receipt and Solscan | `/r/<signature>` | The signature from the payment |
| Seller's payments | `/payments?seller=<wallet>` | At least two past payments |
