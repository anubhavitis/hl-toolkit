import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";

export function WalletButton() {
  const { isConnected, chain } = useAccount();
  // RainbowKit's account popup doesn't open on networks we don't list, so offer its network popup there.
  const chainStatus = isConnected && !chain ? "full" : "none";
  return <ConnectButton chainStatus={chainStatus} showBalance={false} />;
}
