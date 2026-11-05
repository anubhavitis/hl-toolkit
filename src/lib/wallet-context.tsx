import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { createWalletClient, custom, getAddress, type Address, type WalletClient } from "viem";
import { useInjectedWallets, type DiscoveredWallet } from "@/lib/wallets";

type WalletState = {
  wallet?: WalletClient;
  account?: Address;
  connecting: boolean;
  error?: string;
  wallets: DiscoveredWallet[];
  connect: (provider: any, name: string) => Promise<void>;
  disconnect: () => void;
  dialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
};

const WalletContext = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const wallets = useInjectedWallets();
  const [provider, setProvider] = useState<any>();
  const [wallet, setWallet] = useState<WalletClient>();
  const [account, setAccount] = useState<Address>();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string>();
  const [dialogOpen, setDialogOpen] = useState(false);

  const disconnect = useCallback(() => {
    setProvider(undefined);
    setWallet(undefined);
    setAccount(undefined);
  }, []);

  const connect = useCallback(async (p: any, name: string) => {
    setConnecting(true);
    setError(undefined);
    try {
      if (!p) throw new Error("no injected wallet");
      const client = createWalletClient({ transport: custom(p) });
      const [addr] = await client.requestAddresses();
      setProvider(p);
      setWallet(client);
      setAccount(addr);
      setDialogOpen(false);
    } catch (e: any) {
      setError(`connect ${name} FAILED: ${e.shortMessage ?? e.message}`);
    } finally {
      setConnecting(false);
    }
  }, []);

  useEffect(() => {
    if (!provider?.on) return;
    const onAccounts = (accounts: string[]) =>
      accounts.length ? setAccount(getAddress(accounts[0])) : disconnect();
    provider.on("accountsChanged", onAccounts);
    return () => provider.removeListener?.("accountsChanged", onAccounts);
  }, [provider, disconnect]);

  return (
    <WalletContext.Provider
      value={{ wallet, account, connecting, error, wallets, connect, disconnect, dialogOpen, setDialogOpen }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within WalletProvider");
  return ctx;
}
