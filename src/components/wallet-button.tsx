import { useState } from "react";
import { Check, Copy, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useWallet } from "@/lib/wallet-context";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

function WalletList() {
  const { wallets, connect, connecting } = useWallet();

  if (wallets.length > 0)
    return (
      <div className="grid gap-2">
        {wallets.map((w) => (
          <Button
            key={w.info.uuid}
            variant="outline"
            className="justify-start"
            disabled={connecting}
            onClick={() => connect(w.provider, w.info.name)}
          >
            <img src={w.info.icon} alt="" className="mr-2 h-4 w-4" />
            {w.info.name}
          </Button>
        ))}
      </div>
    );

  if (window.ethereum)
    return (
      <Button
        variant="outline"
        className="justify-start"
        disabled={connecting}
        onClick={() => connect(window.ethereum, "injected")}
      >
        <Wallet className="mr-2 h-4 w-4" />
        Browser wallet
      </Button>
    );

  return <p className="text-sm text-muted-foreground">No wallet detected</p>;
}

function AccountDetails({ account }: { account: string }) {
  const { disconnect, setDialogOpen } = useWallet();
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
          onClick={() => {
            disconnect();
            setDialogOpen(false);
          }}
        >
          Disconnect
        </Button>
      </DialogFooter>
    </>
  );
}

export function WalletButton() {
  const { account, dialogOpen, setDialogOpen } = useWallet();

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {account ? (
        <Button
          variant="outline"
          className="min-w-0 rounded-full font-mono shadow-none"
          onClick={() => setDialogOpen(true)}
        >
          <span className="truncate">{short(account)}</span>
        </Button>
      ) : (
        <Button
          variant="outline"
          className="min-w-0 rounded-full shadow-none"
          onClick={() => setDialogOpen(true)}
        >
          <Wallet className="mr-2 h-4 w-4 shrink-0" />
          <span className="truncate">
            Connect<span className="hidden sm:inline"> wallet</span>
          </span>
        </Button>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{account ? "Connected" : "Connect wallet"}</DialogTitle>
          <DialogDescription>
            {account
              ? "Your connected address."
              : "Choose a wallet to connect."}
          </DialogDescription>
        </DialogHeader>
        {account ? <AccountDetails account={account} /> : <WalletList />}
      </DialogContent>
    </Dialog>
  );
}
