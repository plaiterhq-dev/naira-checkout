# How to test Checkout

Live app: https://crypto-checkout-murex.vercel.app. No sign-up is needed.

## 1. As a seller (about 2 minutes)

1. Open the live app and click **Open demo**, just under "Welcome back" on the sign-in card. You're now in a shared seller account.
2. **Payments**: see a real ₦3,000 sale paid in USDT on Solana, with the rate it got next to Coingecko's.
3. **Checkout Assist** (bottom right): ask "How much have I made in the last 30 days?" or "Why is a payment held?". It answers from the account's real payments and Checkout's seller guide.
4. **Store**: copy or open the store link, and see the products buyers see.
5. **New link**: make a payment link and open it. Links made in the demo account show a demo notice and can't take payments.

Bank, store settings, products, API keys and webhooks are read-only in the demo account.

## 2. As a buyer (about 1 minute)

1. Open the demo storefront: https://crypto-checkout-murex.vercel.app/s/demo-store
2. Switch the currency in the header (NGN, USD, GBP, EUR or ZAR). An approximate price in that currency shows under each naira price.
3. Open a product, tap **Buy now**, and pick USDC, USDT or SOL. You get the exact amount, a Solana address with a countdown, a QR code, and the rate checked against Coingecko.

This is a real checkout on Solana mainnet. Don't send coins unless you mean to pay: it's a real payment. You can see the whole flow without paying.

## 3. As a developer

The API and webhook docs are on the **Developers** page and open to everyone. The demo account can't create API keys, so to call the API, run the app locally:

```
npm install
cp .env.example .env   # then fill in the keys
npm run dev
```

Then open http://localhost:3000, create an account, and make a key on the Developers page.
