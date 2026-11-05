import { encode } from "@msgpack/msgpack";
import {
  concat,
  keccak256,
  parseSignature,
  toHex,
  type Address,
  type Hex,
  type WalletClient,
} from "viem";

const API = "https://api.hyperliquid.xyz";
const ZERO = "0x0000000000000000000000000000000000000000" as const;
export const DEFAULT_TARGET =
  "0xe11A405e62Cff89A4148a6D5c345BE8646705b8d" as const;
export const USDC_PER_REQUEST = 0.0005;

type Sig = { r: Hex; s: Hex; v: number };

export async function info<T>(body: object): Promise<T> {
  const res = await fetch(`${API}/info`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function exchange(action: object, nonce: number, signature: Sig) {
  const res = await fetch(`${API}/exchange`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, nonce, signature, vaultAddress: null }),
  });
  const text = await res.text();
  const body = (() => {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  })();
  if (!res.ok || body?.status !== "ok") throw new Error(JSON.stringify(body));
  return body;
}

function split(sig: Hex): Sig {
  const { r, s, v, yParity } = parseSignature(sig);
  return { r, s, v: v !== undefined ? Number(v) : 27 + yParity };
}

export async function moveSpotToPerps(
  wallet: WalletClient,
  account: Address,
  usdc: string,
) {
  const chainId = await wallet.getChainId();
  const nonce = Date.now();
  const action = {
    type: "usdClassTransfer",
    signatureChainId: toHex(chainId),
    hyperliquidChain: "Mainnet",
    amount: usdc,
    toPerp: true,
    nonce,
  };
  const sig = await wallet.signTypedData({
    account,
    domain: {
      name: "HyperliquidSignTransaction",
      version: "1",
      chainId,
      verifyingContract: ZERO,
    },
    types: {
      "HyperliquidTransaction:UsdClassTransfer": [
        { name: "hyperliquidChain", type: "string" },
        { name: "amount", type: "string" },
        { name: "toPerp", type: "bool" },
        { name: "nonce", type: "uint64" },
      ],
    },
    primaryType: "HyperliquidTransaction:UsdClassTransfer",
    message: {
      hyperliquidChain: "Mainnet",
      amount: usdc,
      toPerp: true,
      nonce: BigInt(nonce),
    },
  });
  return exchange(action, nonce, split(sig));
}

function l1Hash(action: object, nonce: number): Hex {
  const n = new Uint8Array(8);
  new DataView(n.buffer).setBigUint64(0, BigInt(nonce));
  return keccak256(concat([encode(action), n, new Uint8Array([0])]));
}

export async function reserveRequestWeight(
  wallet: WalletClient,
  account: Address,
  weight: number,
  destination: Address,
) {
  const nonce = Date.now();
  const action = {
    type: "reserveRequestWeight",
    weight,
    destination: destination.toLowerCase(),
  };
  const sig = await onL1SigningChain(wallet, () =>
    wallet.signTypedData({
      account,
      domain: {
        name: "Exchange",
        version: "1",
        chainId: 1337,
        verifyingContract: ZERO,
      },
      types: {
        Agent: [
          { name: "source", type: "string" },
          { name: "connectionId", type: "bytes32" },
        ],
      },
      primaryType: "Agent",
      message: { source: "a", connectionId: l1Hash(action, nonce) },
    }),
  );
  return exchange(action, nonce, split(sig));
}

// MetaMask only signs typed data whose domain chainId matches the active chain,
// so switch to a local 1337 chain (anvil) for the signature and switch back.
async function onL1SigningChain<T>(
  wallet: WalletClient,
  sign: () => Promise<T>,
): Promise<T> {
  const original = await wallet.getChainId();
  await wallet.request({
    method: "wallet_addEthereumChain",
    params: [
      {
        chainId: "0x539",
        chainName: "HL L1 signing (local)",
        nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
        rpcUrls: ["http://127.0.0.1:8545"],
      },
    ],
  });
  await wallet.switchChain({ id: 1337 });
  try {
    return await sign();
  } finally {
    await wallet.switchChain({ id: original }).catch(() => {});
  }
}
