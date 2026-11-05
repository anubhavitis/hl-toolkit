# hl-toolkit

Buy Hyperliquid request credits (`reserveRequestWeight`) for a signer wallet. Mainnet.

Live: https://hl-toolkit.vercel.app

## Run

Requires [Bun](https://bun.sh). No Node needed.

```
anvil --chain-id 1337 --port 8545   # HL L1 sigs need domain chainId 1337; MetaMask must be on that chain
bun install
bun dev          # vite dev server on Bun runtime
bun run build    # typecheck + build to dist/
```

## Use

1. Set target wallet (defaults to `DEFAULT_TARGET` in `src/lib/hl.ts`).
2. Connect payer wallet.
3. Move USDC spot → perps if needed.
4. Buy requests: 0.0005 USDC each ($10 = 20k).

Check credits: `POST https://api.hyperliquid.xyz/info {"type":"userRateLimit","user":"0x…"}`
