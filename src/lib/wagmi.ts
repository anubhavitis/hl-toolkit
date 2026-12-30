import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { rainbowWallet } from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { arbitrum, avalanche, base, bsc, hyperEvm, mainnet, optimism, polygon } from "wagmi/chains";

const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID;
if (!projectId) console.warn("VITE_WALLETCONNECT_PROJECT_ID is not set. Connecting Rainbow by QR is disabled.");

// Installed wallets (MetaMask, Rabby, Rainbow's in-app browser) announce themselves, so only
// QR connect needs an entry. RainbowKit's own MetaMask entry can bypass the extension.
const connectors = projectId
  ? connectorsForWallets([{ groupName: "Mobile", wallets: [rainbowWallet] }], { appName: "HL ToolKit", projectId })
  : [];

// Signing works on any chain. These only stop RainbowKit asking to switch on connect.
export const wagmiConfig = createConfig({
  connectors,
  chains: [mainnet, arbitrum, base, optimism, polygon, bsc, avalanche, hyperEvm],
  transports: {
    [mainnet.id]: http(),
    [arbitrum.id]: http(),
    [base.id]: http(),
    [optimism.id]: http(),
    [polygon.id]: http(),
    [bsc.id]: http(),
    [avalanche.id]: http(),
    [hyperEvm.id]: http(),
  },
});
