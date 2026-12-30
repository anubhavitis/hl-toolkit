# hl-toolkit

Buy Hyperliquid request credits (`reserveRequestWeight`) for a signer wallet. Mainnet.

Live: https://hl-toolkit.anubhav.wtf

## Run

Requires [Bun](https://bun.sh). No Node needed.

```
bun install
bun dev          # vite dev server on Bun runtime
bun run test
bun run build    # typecheck + build to dist/
```

Copy `.env.example` to `.env.local` and set `VITE_WALLETCONNECT_PROJECT_ID` to connect Rainbow by QR. It is read at build time.

## Deploy

Cloudflare Workers Builds deploys every push to `main`. Settings, under the `hl-toolkit` Worker > Settings > Builds:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `bun run build` |
| Deploy command | `bunx wrangler deploy` |

To deploy by hand, run `bun run deploy`.

Serves https://hl-toolkit.anubhav.wtf. Wallets save the `/api/l1-rpc` address permanently, so keep that domain working. The old
https://hl-toolkit.vercel.app must stay up for wallets that saved its address.

## Use

1. Set target wallet (defaults to `DEFAULT_TARGET` in `src/lib/hl.ts`).
2. Connect a payer wallet: MetaMask or Rabby in Chrome, Rainbow's in-app browser, or Rainbow by QR.
3. Buy requests: 0.0005 USDC each ($10 = 20k). Unified and manual accounts only. Manual accounts move any shortfall from spot to perps first. Hyperliquid refuses this payment from unified accounts, so the app switches them to manual, buys, and switches back (4 signatures; not possible with open positions or orders).

Hyperliquid purchases are signed for chain ID 1337. MetaMask and Rabby only do that on a matching network, so the first
purchase adds one, served by `api/l1-rpc.ts`. It never holds funds.

Check credits: `POST https://api.hyperliquid.xyz/info {"type":"userRateLimit","user":"0x…"}`
