import { serializeTypedData, type Address, type Hex, type TypedDataDefinition } from "viem";
import { AppError, errorChain, hasText, isRejection } from "@/lib/errors";
import { load, remove, save } from "@/lib/storage";

export type Provider = { request(args: { method: string; params?: unknown }): Promise<unknown> };

export enum SignMethod {
  V4 = "eth_signTypedData_v4",
  Legacy = "eth_signTypedData",
}

export const L1_CHAIN_ID = "0x539";

// Wallets keep the URL the network was first added with, so it must be permanent.
export const L1_RPC_URL = import.meta.env?.VITE_L1_RPC_URL || "https://hl-toolkit.anubhav.wtf/api/l1-rpc";
const RETURN_CHAIN_KEY = "l1-return-chain";

export async function readChainId(provider: Provider): Promise<Hex> {
  return `0x${Number(await provider.request({ method: "eth_chainId" })).toString(16)}`;
}

// Talks to the provider directly: viem retries failed requests, which would reopen a cancelled prompt.
export function typedDataSigner(provider: Provider, account: Address, method: SignMethod) {
  return {
    getAddresses: async () => [account],
    getChainId: async () => Number(await readChainId(provider)),
    signTypedData: async (args: TypedDataDefinition) =>
      (await provider.request({ method, params: [account, serializeTypedData(args)] })) as Hex,
  };
}

const isRainbowMismatch = (error: unknown) =>
  errorChain(error).some((e) => e.code === -32600 && e.message === "Chain Id mismatch");

const isChainMismatch = (error: unknown) => hasText(error, /chain\s?id/i);

const switchTo = (provider: Provider, chainId: string) =>
  provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });

async function enterL1Chain(provider: Provider, confirmAddNetwork: () => Promise<boolean>) {
  try {
    await switchTo(provider, L1_CHAIN_ID);
  } catch (error) {
    // Wallets disagree on the code for an unknown network (4902, or -32603 in Rabby).
    if (isRejection(error)) throw error;
    if (!(await confirmAddNetwork())) throw new AppError("Cancelled. The signing network was not added.");
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: L1_CHAIN_ID,
          chainName: "Hyperliquid signing",
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: [L1_RPC_URL],
        },
      ],
    });
    if ((await readChainId(provider)) !== L1_CHAIN_ID) await switchTo(provider, L1_CHAIN_ID);
  }
  if ((await readChainId(provider)) !== L1_CHAIN_ID)
    throw new AppError("The wallet did not switch to the signing network.");
}

export async function needsChainRestore(provider: Provider): Promise<boolean> {
  return !!load<string>(RETURN_CHAIN_KEY) && (await readChainId(provider)) === L1_CHAIN_ID;
}

export async function restoreChain(provider: Provider): Promise<void> {
  const original = load<string>(RETURN_CHAIN_KEY);
  if (original && (await readChainId(provider)) === L1_CHAIN_ID) await switchTo(provider, original);
  remove(RETURN_CHAIN_KEY);
}

async function onL1Chain<T>(
  provider: Provider,
  confirmAddNetwork: () => Promise<boolean>,
  sign: () => Promise<T>,
): Promise<T> {
  const original = await readChainId(provider);
  save(RETURN_CHAIN_KEY, original);
  try {
    await enterL1Chain(provider, confirmAddNetwork);
    return await sign();
  } finally {
    // A failed switch back must not hide the signature; the saved chain lets the UI offer it again.
    await (async () => {
      if ((await readChainId(provider)) === L1_CHAIN_ID) await switchTo(provider, original);
      remove(RETURN_CHAIN_KEY);
    })().catch(() => {});
  }
}

// `sign` runs again after a refusal, so it can rebuild anything time-sensitive.
export async function signForL1<T>(
  provider: Provider,
  confirmAddNetwork: () => Promise<boolean>,
  sign: (method: SignMethod) => Promise<T>,
): Promise<T> {
  try {
    return await sign(SignMethod.V4);
  } catch (error) {
    if (isRejection(error)) throw error;
    if (isRainbowMismatch(error)) return sign(SignMethod.Legacy);
    if (!isChainMismatch(error) || (await readChainId(provider)) === L1_CHAIN_ID) throw error;
    return onL1Chain(provider, confirmAddNetwork, () => sign(SignMethod.V4));
  }
}
