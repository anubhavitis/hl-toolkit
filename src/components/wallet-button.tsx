import { useState } from "react";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { Check, Copy, Wallet } from "lucide-react";
import { useAccount, useConnections, useDisconnect } from "wagmi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

// Disconnecting only the current wallet would make wagmi switch to another connected one.
function useDisconnectAll() {
  const connections = useConnections();
  const { disconnectAsync } = useDisconnect();
  return async () => {
    for (const { connector } of connections) await disconnectAsync({ connector }).catch(() => {});
  };
}

function AccountDetails({ account, onClose }: { account: string; onClose: () => void }) {
  const disconnectAll = useDisconnectAll();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(account);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <p className="break-all font-mono text-sm">{account}</p>
      <DialogFooter>
        <Button variant="outline" onClick={copy}>
          {copied ? (
            <Check className="mr-2 h-4 w-4" />
          ) : (
            <Copy className="mr-2 h-4 w-4" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button
          variant="outline"
          onClick={async () => {
            onClose();
            await disconnectAll();
          }}
        >
          Disconnect
        </Button>
      </DialogFooter>
    </>
  );
}

export function WalletButton() {
  const { address, isConnected } = useAccount();
  const { openConnectModal } = useConnectModal();
  const [open, setOpen] = useState(false);

  if (!isConnected || !address)
    return (
      <Button
        variant="outline"
        className="min-w-0 rounded-full shadow-none"
        onClick={() => openConnectModal?.()}
      >
        <Wallet className="mr-2 h-4 w-4 shrink-0" />
        <span className="truncate">
          Connect<span className="hidden sm:inline"> wallet</span>
        </span>
      </Button>
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="outline"
        className="min-w-0 rounded-full font-mono shadow-none"
        onClick={() => setOpen(true)}
      >
        <span className="truncate">{short(address)}</span>
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connected</DialogTitle>
          <DialogDescription>Your connected address.</DialogDescription>
        </DialogHeader>
        <AccountDetails account={address} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
