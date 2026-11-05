import { useEffect, useState } from "react";

export type DiscoveredWallet = {
  info: { uuid: string; name: string; icon: string; rdns: string };
  provider: any;
};

// EIP-6963: each installed wallet announces itself, so the page can offer a choice.
export function useInjectedWallets(): DiscoveredWallet[] {
  const [wallets, setWallets] = useState<DiscoveredWallet[]>([]);

  useEffect(() => {
    const onAnnounce = (event: Event) => {
      const detail = (event as CustomEvent<DiscoveredWallet>).detail;
      setWallets((list) =>
        list.some((w) => w.info.uuid === detail.info.uuid) ? list : [...list, detail],
      );
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    return () => window.removeEventListener("eip6963:announceProvider", onAnnounce);
  }, []);

  return wallets;
}
