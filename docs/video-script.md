# Demo video script

About 2 minutes 55 seconds, under the 3-minute limit. Screen recording with voice-over at 1440 × 900, on the live site (https://crypto-checkout-murex.vercel.app). Speak plainly and warmly, and let each screen sit for a beat before talking over it. Say "Data by Coingecko API" at least once.

The thread through the whole video: **a Nigerian merchant who has never touched crypto gets paid in it anyway.** Every section comes back to her.

Before recording:
- **The buyer part is one real payment.** The site runs on Busha production and Solana mainnet, so sections 4 to 6 record a real purchase of the Zobo drink (₦3,000, about $2) from the demo store. Use a browser wallet with a few dollars of USDC and a little SOL for fees, and pay in USDC so the payment shows as a marker on the chart in section 7.
- Connect that wallet to the site once beforehand, so the pay button is one click on camera.
- Busha's conversion takes a while after the coins arrive. Keep recording, then cut the wait in editing.
- Sign in with "Try the demo account" in a merchant window. Use a second window (or a private window) for the buyer.
- In section 3, give the link a title that's clearly yours, such as "Video demo". The demo account is shared, so judges will see it in the link list. Don't pay that link: it only shows how links are made.
- Keep new links at ₦3,500 or more. Busha won't take a deposit under 2 USDC at its own rate, so a cheaper link shows a warning on the form and can show an error when a coin is picked. The ₦3,000 Zobo drink has worked.
- Check that the three coin cards (USDC, USDT, SOL) all show, and after paying, that the receipt has "View on Solscan". If either is missing, adjust the voice-over.

---

## 1. The story · 0:00 to 0:35

**Screen:** the demo store, /s/demo-store, scrolling slowly over the four products. Hold on the Ankara set.

> Meet a woman in Lagos who sells Ankara sets online. Her customers are in Lagos, London and Houston, and many of them would rather pay in dollar stablecoins.
>
> But she has never used crypto, and neither have most sellers like her. Wallets, seed phrases, networks, gas fees: using crypto today means being a bit of a nerd. So she asks for an international bank transfer, waits days for it, and pays fees on the way. Or she turns the sale down.

## 2. The idea · 0:35 to 0:55

**Screen:** the sign-in page. Point at the email field.

> Checkout is for her. She signs up with her email, adds her bank account, and can take payments straight away. Her customers pay in crypto on Solana. She gets naira, and never opens a wallet. She takes crypto without touching crypto.

## 3. The merchant · 0:55 to 1:25

**Screen:** click "Try the demo account". On New link, type "Video demo", price ₦5,000. Turn on "Add a markup" and set 2%. Point at "What happens when they pay".

> A payment link is like an invoice: a title and a price, in naira or in dollars, pounds, euros or rand. An optional markup covers the conversion fee. She sees roughly what the buyer pays in each coin, at Coingecko's live rate.

**Screen:** click "Create payment link", then "Copy link". Click Store in the sidebar and point at the bank account card.

> She shares it on WhatsApp or Instagram, or puts her whole store online. This is where she adds her bank account.

## 4. The buyer pays · 1:25 to 1:55

**Screen:** in the buyer window, open the demo store and click Buy on the Zobo drink. Pick USDC. Point at "Send exactly", the address, the QR code and "Time left".

> Now the buyer, from anywhere. They pick a coin: USDC, USDT or SOL. Busha quotes the exact amount and gives an address just for this payment, with a countdown. Phantom, Solflare and most Solana wallets can scan the QR code.

**Screen:** point at the Rate card and its "vs market" line.

> The buyer is protected too. Busha's rate is checked against Coingecko's. If it's more than 3% worse, the address is refused. A stablecoin off its $1 peg is paused.

## 5. One signature · 1:55 to 2:10

**Screen:** click "Pay from a browser wallet", then the "Pay … USDC from this wallet" button, and approve in the wallet. Show "Seen on Solana, confirming…" and "Payment received, converting…". Cut the wait, then show Paid.

> One signature. The coins land on Solana in seconds, from anywhere, not days like a bank transfer. Busha converts them to naira, and the payout to her bank starts.

## 6. The receipt · 2:10 to 2:28

**Screen:** the paid view, then the receipt page. Point at the Rate card and the line "Market rate from Coingecko" under it. Click "View on Solscan" and come back, then click "Download receipt".

> The buyer gets a receipt, with the rate next to Coingecko's market rate, and the Solana transaction as proof. It downloads in one click.

## 7. The merchant's payments · 2:28 to 2:45

**Screen:** back in the merchant window, Payments. Point at the payment row, then hover the new marker on the chart.

> On her side, it reads like a bank statement: what came in, the naira she gets, and where her payout stands. No wallet, no keys.

The demo store has no bank by design, so its payment shows "Held, demo store". Don't claim on camera that this payment reached a bank.

## 8. Close · 2:45 to 2:55

**Screen:** the demo store, "Data by Coingecko API" in view.

> Checkout. Her customers pay in crypto. She gets naira, and never has to touch crypto. Data by Coingecko API.

---

## Shot list

| Shot | Page | Needs |
|---|---|---|
| Storefront | /s/demo-store | Nothing |
| Sign-in | / | Signed out |
| New link | / | "Try the demo account" |
| Store and bank card | /store | Demo account |
| Coin picker, address, QR, countdown | /c/… | A Buy click from the store |
| Paying, converting, Paid | /c/… | Connected browser wallet with USDC and a little SOL |
| Receipt, Solscan and download | /r/… | The real payment |
| Payments and chart | /payments | Demo account, the USDC payment |
