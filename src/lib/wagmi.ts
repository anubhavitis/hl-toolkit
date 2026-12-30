import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { injectedWallet, rainbowWallet } from "@rainbow-me/rainbowkit/wallets";
import { defineChain } from "viem";
import { createConfig, http } from "wagmi";
import { disconnect, getConnections, watchAccount } from "wagmi/actions";
import { arbitrum, avalanche, base, bsc, hyperEvm, mainnet, optimism, polygon } from "wagmi/chains";
import { L1_CHAIN_ID, L1_RPC_URL } from "@/lib/l1-signing";
import { ListedWallet, listedWallets, type InjectedProvider } from "@/lib/listed-wallets";

const WALLETS = { [ListedWallet.Rainbow]: rainbowWallet, [ListedWallet.Injected]: injectedWallet };

const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID;
if (!projectId) console.warn("VITE_WALLETCONNECT_PROJECT_ID is not set. Connecting Rainbow by QR is disabled.");

// Desktop wallets announce themselves and RainbowKit lists them. Its phone popup ignores
// announcements, so a wallet app's own browser needs an entry here.
// RainbowKit's own MetaMask entry can bypass the extension, so it isn't used.
const wallets = listedWallets({
  isPhone: /android|iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
  injected: (window as { ethereum?: InjectedProvider }).ethereum,
  hasProjectId: Boolean(projectId),
}).map((kind) => WALLETS[kind]);
const connectors = wallets.length
  ? connectorsForWallets([{ groupName: "Wallets", wallets }], { appName: "HL ToolKit", projectId: projectId ?? "" })
  : [];

// Listed so RainbowKit doesn't show "Wrong network" while a purchase is being signed.
const l1Signing = defineChain({
  id: Number(L1_CHAIN_ID),
  name: "Hyperliquid signing",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [L1_RPC_URL] } },
});

// Signing works on any chain. These only stop RainbowKit asking to switch.
export const wagmiConfig = createConfig({
  connectors,
  chains: [mainnet, arbitrum, base, optimism, polygon, bsc, avalanche, hyperEvm, l1Signing],
  transports: {
    [mainnet.id]: http(),
    [arbitrum.id]: http(),
    [base.id]: http(),
    [optimism.id]: http(),
    [polygon.id]: http(),
    [bsc.id]: http(),
    [avalanche.id]: http(),
    [hyperEvm.id]: http(),
    [l1Signing.id]: http(),
  },
});

// Disconnecting the current wallet makes wagmi fall back to another connected one, which would
// silently change the payer. Disconnect the rest too.
watchAccount(wagmiConfig, {
  async onChange(account, previous) {
    if (account.status !== "connected" || previous.status !== "connected") return;
    const connections = getConnections(wagmiConfig);
    if (connections.some(({ connector }) => connector.uid === previous.connector.uid)) return;
    for (const { connector } of connections) await disconnect(wagmiConfig, { connector }).catch(() => {});
  },
});
