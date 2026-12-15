/**
 * Buyer help articles, shown in full at /help (linked from every checkout). Checkout Assist also searches them
 * (src/lib/help.ts) for "what does my buyer see" questions. Shared by server and client. Keep each one short and true to the app.
 */
export type HelpArticle = { id: string; title: string; body: string };

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "how-to-pay",
    title: "How to pay, step by step",
    body: `Pick a coin from the ones offered: USDC, USDT and, when it's available, SOL. The page then shows the exact amount to send, an address made just for this payment, a QR code and a countdown showing how long the address works. Send exactly that amount of that coin to that address, on the Solana network. You can scan the QR code with a Solana wallet app, copy the amount and address into your wallet or exchange, or press "Pay from a browser wallet" if you have one in your browser. Keep the page open: it changes to Paid a few seconds after your payment arrives, and you get a receipt.`,
  },
  {
    id: "which-coin",
    title: "USDC, USDT or SOL: which should I pick?",
    body: `USDC and USDT are stablecoins: each is meant to be worth one US dollar, so the amount you see is close to the price in dollars. SOL is Solana's own coin and its price moves, so the amount shown is an estimate until you pick it and get the exact amount. SOL isn't always offered: when it isn't, its button says "Not available yet". Pick whichever offered coin you already hold on Solana. If you are buying crypto just to pay, USDC is usually the simplest. A stablecoin trading away from its $1 peg is paused at checkout until it recovers.`,
  },
  {
    id: "wallets",
    title: "Which wallets can I use?",
    body: `Any wallet that can send tokens on the Solana network works. Phantom and Solflare can scan the QR code, which fills in the address, coin and amount for you. Other Solana wallets can scan it too, or you can copy the amount and address by hand. On a computer with a browser wallet, press "Pay from a browser wallet" to send in one click. You don't need an account with Checkout to pay.`,
  },
  {
    id: "exchange",
    title: "Paying from an exchange",
    body: `You can send from an exchange account instead of a wallet. Choose withdraw, pick the same coin shown on the checkout (USDC, USDT or SOL), and choose the Solana network (sometimes called SOL or SPL). Paste the address from the checkout and check it carefully. Many exchanges take their withdrawal fee out of the amount you enter, so make sure the amount that will arrive is at least the exact amount shown; add the fee on top if needed. Withdrawals from some exchanges take a few minutes, so send well before the countdown ends.`,
  },
  {
    id: "no-crypto",
    title: "I don't have any crypto yet",
    body: `You need some USDC, USDT or SOL on the Solana network first. Buy it on a regulated exchange or app available where you live, with a card or bank transfer, then withdraw it to the checkout's address on the Solana network (see "Paying from an exchange"). Buy a little more than the amount shown, to cover the exchange's withdrawal fee. If buying takes a while, you can come back and pick a coin again to get a fresh address and countdown.`,
  },
  {
    id: "network",
    title: "Solana network only",
    body: `The address only accepts coins sent on the Solana network. Don't send from Ethereum, Tron, BNB Smart Chain, Base or any other network, even if your exchange offers it for USDC or USDT: coins sent on the wrong network don't arrive and may not be recoverable. Also send only the coin you picked: if you picked USDC, send USDC, not USDT or SOL.`,
  },
  {
    id: "exact-amount",
    title: "Why the exact amount matters",
    body: `Send exactly the amount shown, or slightly more. It is already rounded up to the coin's smallest unit, so sending exactly that amount is never short. If less arrives, the payment may not complete, and the receipt will show only what arrived. Use the copy button next to the amount to avoid typing mistakes. If you send from an exchange, make sure its withdrawal fee isn't taken out of the amount that arrives.`,
  },
  {
    id: "countdown",
    title: "The countdown and expired addresses",
    body: `Each address is made for one payment and only works until its countdown ends. Don't send to an address after its countdown has ended. If it runs out before you pay, pick a coin again to get a fresh quote and a new address. If you sent your payment just before it ran out, keep the page open: Checkout keeps watching Solana for it. Never reuse an address from an old payment.`,
  },
  {
    id: "rate",
    title: "The rate and the Coingecko check",
    body: `The amount is set by the conversion rate quoted for your payment. Before the address is shown, that rate is checked against Coingecko's market rate. If it is more than 3% worse for you than the market, the address is refused and you are asked to try another coin or try again shortly. The checkout shows the rate next to the market, for example "+7.9% vs market", where a positive number means you are getting more naira per coin than the market rate. Your receipt shows both rates too.`,
  },
  {
    id: "fees",
    title: "Network fees",
    body: `Solana's network fee is tiny, usually about one naira or less, and is paid by whoever sends the transaction. If you send USDC or USDT from your own wallet, keep a little SOL in it to pay that fee, or the wallet can't send. If you send from an exchange, the exchange charges its own withdrawal fee instead. Checkout doesn't add a fee for buyers; any markup is already in the price shown.`,
  },
  {
    id: "after-paying",
    title: "What happens after I pay",
    body: `Solana confirms a payment within seconds. The checkout first shows "Seen on Solana, confirming…", then changes to Paid. You get a receipt with the amount, the rate next to Coingecko's, the network fee and the Solana transaction, which anyone can check on Solscan. You can open the receipt, keep its link or download it as an image. The merchant is told it's paid and receives naira; you don't need to do anything else.`,
  },
  {
    id: "problems",
    title: "Sent the wrong amount, or need a refund?",
    body: `Payments on Solana can't be reversed by Checkout. If you sent too little, the wrong coin, or to an expired address, or you need a refund, contact the merchant directly, the same way you found this payment link, and give them your transaction ID (from your wallet or exchange) or your receipt link. Don't send a second payment until the merchant has told you what to do.`,
  },
  {
    id: "local-price",
    title: "Prices in my own currency",
    body: `The store and checkout can show each price in your own currency, for example "about £10.50", using Coingecko's live rates. It's a guide only: what you actually pay is the exact coin amount shown after you pick a coin. You can change the currency with "Show prices in" on the store page.`,
  },
  {
    id: "safety",
    title: "Staying safe",
    body: `Checkout will never ask for your seed phrase, recovery words or private key, and nobody from Checkout will message you to help you pay. Only send to the address shown on the checkout page itself, and check the first and last few characters after pasting. The address changes for every payment, so never copy one from a chat or an old payment.`,
  },
];
