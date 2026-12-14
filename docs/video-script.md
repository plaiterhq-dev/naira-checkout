# Demo video script

About 2 minutes 45 seconds, under the 3-minute limit. Screen recording with voice-over at 1440 × 900, on the live site (https://crypto-checkout-murex.vercel.app). Speak plainly and let each screen sit for a beat before talking over it. Say "Data by Coingecko API" at least once.

Before recording:
- **The buyer part is one real payment.** The site runs on Busha production and Solana mainnet, so sections 3 to 5 record a real purchase of the Zobo drink (₦3,000, about $2) from the demo store. Use a browser wallet with a few dollars of USDC and a little SOL for fees, and pay in USDC so the payment shows as a marker on the chart in section 6.
- Connect that wallet to the site once beforehand, so the pay button is one click on camera.
- Busha's conversion takes a while after the coins arrive. Keep recording, then cut the wait in editing.
- Sign in with "Try the demo account" in a merchant window. Use a second window (or a private window) for the buyer.
- In section 2, give the link a title that's clearly yours, such as "Video demo". The demo account is shared, so judges will see it in the link list. Don't pay that link: it only shows how links are made.
- Keep new links at ₦3,500 or more. Busha won't take a deposit under 2 USDC at its own rate, so a cheaper link can show an error when a coin is picked. The ₦3,000 Zobo drink has worked.
- Check that the three coin cards (USDC, USDT, SOL) all show, and after paying, that the receipt has "View on Solscan". If either is missing, adjust the voice-over.

---

## 1. The problem · 0:00 to 0:20

**Screen:** the demo store, /s/demo-store, with the four products.

> More and more Nigerian shoppers hold stablecoins. But a small shop needs naira in the bank. Today that sale means agreeing a rate over chat, sending coins to someone's personal wallet, and cashing out by hand. Checkout turns that into one link.

## 2. The merchant · 0:20 to 0:55

**Screen:** the sign-in page. Point at the email field, then click "Try the demo account".

> Merchants sign in with a code sent to their email. No wallet, no password. Here I'm using the demo account judges can open too.

**Screen:** New link. Type "Video demo", price ₦5,000. Turn on "Add a markup" and set 2%. Point at "What happens when they pay".

> They type a price in naira, or in dollars, pounds, euros or rand. A small markup covers the conversion. Below, they see what the buyer pays in each coin at Coingecko's live rate.

**Screen:** click "Create payment link", then "Copy link". Click Store in the sidebar.

> They can share a link, a whole storefront, or start checkouts from their own website with the API.

## 3. The buyer picks a coin · 0:55 to 1:35

**Screen:** in the buyer window, open the demo store and click Buy on the Zobo drink. The checkout loads.

> The buyer sees the price in naira and a card for each coin: USDC, USDT or SOL on Solana.

**Screen:** pick USDC. Point at "Send exactly", the address, the QR code and "Time left".

> They pick a coin. Busha quotes the exact amount and gives a deposit address just for this payment, with a countdown. Any Solana wallet can scan the QR code.

**Screen:** point at the Rate card and its "vs market" line.

> Before the address appears, Busha's rate is checked against Coingecko's. If it's more than 3% worse, the address is refused. A stablecoin off its $1 peg is paused.

## 4. Paying · 1:35 to 1:55

**Screen:** click "Pay from a browser wallet", then the "Pay … USDC from this wallet" button, and approve in the wallet. Show "Seen on Solana, confirming…" and "Payment received, converting…". Cut the wait, then show Paid.

> They can also pay from a browser wallet. One signature. The page follows the payment on Solana while Busha converts it to naira.

## 5. The receipt · 1:55 to 2:15

**Screen:** the paid view, then the receipt page. Point at the Rate card and the line "Market rate from Coingecko" under it. Click "View on Solscan" and come back, then click "Download receipt".

> The buyer gets a receipt with the rate they paid next to Coingecko's at that moment, and the Solana transaction. They can download it to keep.

## 6. The merchant's payments · 2:15 to 2:35

**Screen:** back in the merchant window, Payments. Hover the new marker on the chart.

> The merchant sees every payment: what was sent, the naira received, the rate against Coingecko's, and where the payout stands. The naira goes to the bank account they add on the Store page.

The demo store has no bank by design, so its payment shows "Held, demo store". Don't claim on camera that this payment reached a bank.

## 7. Close · 2:35 to 2:45

**Screen:** the demo store, "Data by Coingecko API" in view.

> Checkout: price in naira, get paid in crypto on Solana, receive naira. Data by Coingecko API.

---

## Shot list

| Shot | Page | Needs |
|---|---|---|
| Storefront | /s/demo-store | Nothing |
| Sign-in and new link | / | "Try the demo account" |
| Store address | /store | Demo account |
| Coin picker, address, QR, countdown | /c/… | A Buy click from the store |
| Paying, converting, Paid | /c/… | Connected browser wallet with USDC and a little SOL |
| Receipt, Solscan and download | /r/… | The real payment |
| Payments and chart | /payments | Demo account, the USDC payment |
