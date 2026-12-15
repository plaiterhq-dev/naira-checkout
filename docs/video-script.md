# Demo video script

The script of the demo video, about 2:40 long, under the 3-minute limit. It was recorded from the live site (https://crypto-checkout-murex.vercel.app) with a scripted cursor, except the sign-up scene (see below), then given a voice-over, captions and music. The captions are the voice-over word for word.

The thread through the whole video: **a Nigerian merchant who has never touched crypto gets paid in it anyway.** Checkout is shown first as a payment gateway (a store and an API that take payments at scale), with payment links as the one-off option.

Notes for re-recording:
- Record scenes 8 and 9 in one run (`node record.mjs buyer help`) so the countdown carries on between them.
- The site runs on Busha production and Solana mainnet. Picking a coin on a checkout asks Busha for a real deposit address, so the buyer scene creates one (nobody pays it; it expires after an hour).
- The paid and receipt scenes use a real payment made earlier, in USDT, which is why the coin differs from the buyer scene.
- New sign-ups are paused on the live site, so the sign-up scene is recorded on a local copy of the app (`BASE=http://localhost:3100 node record.mjs signup`), where sign-up is open. It uses the same email as the bank and link scenes, which sign in to that account on the live site. The demo account can't add a bank, and the video doesn't type an account number.
- Keep new links at ₦3,500 or more: Busha won't take a deposit under 2 USDC at its own rate.
- Scene 9 asks the live help chat one real question, which is one Claude API call (about a cent). It needs `ANTHROPIC_API_KEY` set in Vercel, which it is. Ask it on the same fresh checkout as scene 8, while the address is live, so the answer knows the coin and the countdown. The answer takes a few seconds: cut most of that wait in the edit so the scene fits 12 seconds.

---

## 1. The story · 0:00 to 0:23

**Screen:** The demo store, /s/demo-store, signed out. The cursor moves over the Ankara set, the tote bag and the shea butter, scrolls to the Zobo drink and back.

> Meet a woman in Lagos who sells Ankara sets online, to customers in Lagos, London and Houston.
>
> Many of them would rather pay in dollar stablecoins. But she has never used crypto.
>
> Wallets, seed phrases, networks, gas fees: using crypto today means being a bit of a nerd.
>
> So she waits days for international bank transfers, or turns the sale down.

## 2. The idea · 0:23 to 0:34

**Screen:** The sign-in screen, signed out: "Welcome back", with the "Judging Checkout? Open demo" card above the tabs, the email field, then "Create an account".

> Checkout is a payment gateway for sellers like her.
>
> Her customers pay in crypto on Solana. She gets naira in her bank. She takes crypto without touching crypto.

## 3. Sign-up · 0:34 to 0:39

**Screen:** "Create account", on its own page with no app navigation: an email and a password (shown as dots) are typed, then the button is pressed and she lands on the dashboard, her email and avatar at the bottom of the sidebar. Recorded on a local copy, since new sign-ups are paused on the live site.

> She creates an account with her email and a password, like any other app.

## 4. The bank account · 0:39 to 0:49

**Screen:** The dashboard's "Add your bank account" banner (its button under the text) opens the bank form on the Store page, still in the dashboard. A bank is chosen; the cursor goes to the account number and "Check account". No account number is typed in the video.

> Next, she adds the bank account her naira goes to.
>
> We check the name on the account before saving it. Until then, payments wait for her.

## 5. The storefront · 0:49 to 0:58

**Screen:** The public store, signed out. "Show prices in" is switched to British pound, so each price shows "about £…" under the naira price.

> She lists her products once, and her store is live at its own address.
>
> Buyers abroad see each price in their own currency, at Coingecko's live rate.

## 6. The API · 0:58 to 1:09

**Screen:** The Developers page, in her account: "Create a checkout", then "Webhooks".

> Selling from her own website? The API creates a checkout for every order.
>
> A signed webhook tells her site the moment it's paid. That's payments at scale.

## 7. A payment link · 1:09 to 1:16

**Screen:** The new account's New link page: a title and price are typed, "Create payment link", then "Copy link" ("Copied").

> For a one-off sale, a payment link takes seconds. One tap creates it, another copies it.

## 8. The buyer pays · 1:16 to 1:41

**Screen:** The store, signed out: Buy on the Zobo drink opens a fresh checkout. USDC is picked, which asks Busha for a live address: the exact amount, the address, the QR code and the countdown. Then the rate against Coingecko's. The "Need help paying?" chat button waits at the bottom right.

> Now the buyer, from anywhere. They pick a coin: USDC, USDT or SOL.
>
> They get the exact amount and an address just for this payment, with a countdown.
>
> Phantom, Solflare and most Solana wallets can scan the QR code.
>
> The buyer is protected: the rate is checked against Coingecko's. This one beats the market. More than 3% worse, and it's refused.

## 9. Help while paying · 1:41 to 1:54

**Screen:** The same checkout: the "Need help paying?" button at the bottom right opens the help chat over the page. "How do I pay from my Binance account?" is typed and sent. The answer appears (pick the Solana network, send the same coin, make sure at least the exact amount arrives, before the countdown ends), with "From our help articles" links underneath.

> First time paying in crypto? The buyer can just ask, in their own words.
>
> Claude answers from Checkout's help articles, knows what's on their checkout, and links the articles it answered from.

## 10. A real payment · 1:54 to 2:15

**Screen:** The paid view of a real mainnet payment made earlier: 2.03 USDT for the ₦3,000 Zobo drink, then "Open receipt".

> Here's a real payment made earlier on Solana mainnet, in USDT: 2.03 USDT for a ₦3,000 Zobo drink.
>
> On Solana it lands in seconds, not days. This one's network fee was under one naira.
>
> It's converted to naira. In a live store, that goes straight to her bank.

## 11. The receipt · 2:15 to 2:22

**Screen:** The receipt for that payment: the rate and Coingecko's, then the Confirmed on Solana and Network fee rows, and "View on Solscan".

> The buyer gets a receipt: the rate next to Coingecko's, the network fee, and the Solana transaction as proof.

## 12. The merchant's payments · 2:22 to 2:28

**Screen:** The demo account's Payments page: the Coingecko chart and the receipt row, "Held, demo store".

> On her side, it reads like a bank statement. No wallet, no keys.

## 13. Close · 2:28 to 2:36

**Screen:** The demo store again, ending on "Data by Coingecko API" in the corner.

> Checkout. Anyone can take crypto, without touching crypto.
>
> Data by Coingecko API.

The voice says "Check out" here: the text-to-speech voice mispronounces "Checkout" said on its own.

## End card · 2:36 to 2:40

**Screen:** The Checkout logo on the dark background, with "Powered by Coingecko" faintly under it. No narration.
