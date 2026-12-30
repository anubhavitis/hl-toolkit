import { privateKeyToAccount } from "viem/accounts";
import type { Provider } from "@/lib/l1-signing";

export const owner = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

export enum Kind {
  MetaMask,
  Rabby,
  RainbowInApp,
  RainbowQr,
}

const rpcError = (code: number, message: string) => Object.assign(new Error(message), { code });

type Options = { knows1337?: boolean; reject?: string; failSwitchBack?: boolean };

export function fakeWallet(kind: Kind, options: Options = {}) {
  let chain = 8453;
  let known = options.knows1337 ?? false;
  const calls: string[] = [];
  const provider: Provider = {
    async request({ method, params }) {
      const args = params as any[];
      if (method === "eth_chainId") return `0x${chain.toString(16)}`;
      calls.push(method);
      if (options.reject === method) throw rpcError(4001, "User rejected the request.");
      if (method === "wallet_switchEthereumChain") {
        const next = Number(args[0].chainId);
        if (next === 1337 && !known) throw rpcError(kind === Kind.Rabby ? -32603 : 4902, 'Unrecognized chain ID "0x539"');
        if (next !== 1337 && options.failSwitchBack) throw rpcError(-32603, "switch failed");
        chain = next;
        return null;
      }
      if (method === "wallet_addEthereumChain") {
        known = true;
        chain = 1337;
        return null;
      }
      if (method === "eth_signTypedData_v4" || method === "eth_signTypedData") {
        const data = JSON.parse(args[1]);
        const wanted = Number(data.domain.chainId);
        if (method === "eth_signTypedData_v4" && wanted !== chain) {
          if (kind === Kind.MetaMask)
            throw rpcError(-32603, `Provided chainId "${wanted}" must match the active chainId "${chain}"`);
          if (kind === Kind.Rabby) throw rpcError(-32602, "chainId should be same as current chainId");
          if (kind === Kind.RainbowInApp) throw rpcError(-32600, "Chain Id mismatch");
        }
        delete data.types.EIP712Domain;
        return owner.signTypedData(data);
      }
      throw rpcError(-32601, method);
    },
  };
  return { provider, calls, chain: () => chain };
}
