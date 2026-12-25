import { encode } from "@msgpack/msgpack";
import {
  concat,
  getTypesForEIP712Domain,
  keccak256,
  parseSignature,
  serializeTypedData,
  toHex,
  type Address,
  type Hex,
  type TypedDataDefinition,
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

// TEMPORARY: Rainbow's in-app browser rejects v4 typed data whose chainId isn't the
// active chain (-32600 "Chain Id mismatch"), and it can't switch to 1337. It accepts
// the same payload, with the same prompt, via the legacy eth_signTypedData.
// To remove: delete this and call wallet.signTypedData directly.
async function signL1(
  wallet: WalletClient,
  args: TypedDataDefinition & { account: Address },
): Promise<Hex> {
  try {
    return await wallet.signTypedData(args);
  } catch (e: any) {
    if (e?.code !== -32600 || e?.details !== "Chain Id mismatch") throw e;
    const { account, domain, types, primaryType, message } = args;
    const data = serializeTypedData({
      domain,
      types: { EIP712Domain: getTypesForEIP712Domain({ domain }), ...types },
      primaryType,
      message,
    });
    // No retries: viem would re-open the prompt after the user rejects it in Rainbow.
    return wallet.request<{
      Method: "eth_signTypedData";
      Parameters: [Address, string];
      ReturnType: Hex;
    }>(
      { method: "eth_signTypedData", params: [account, data] },
      { retryCount: 0 },
    );
  }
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
  const sig = await signL1(wallet, {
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
  });
  return exchange(action, nonce, split(sig));
}
