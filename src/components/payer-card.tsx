import { useEffect, useRef, useState } from "react";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAddress, type Address } from "viem";
import { useAccount } from "wagmi";
import { AddNetworkDialog } from "@/components/add-network-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AccountMode,
  FundingKind,
  accountExists,
  fetchAccount,
  planFunding,
  spendable,
  type AccountState,
} from "@/lib/account";
import { fromMicro, quote } from "@/lib/amounts";
import { AppError, describeError } from "@/lib/errors";
import { needsChainRestore, restoreChain, type Provider } from "@/lib/l1-signing";
import {
  Outcome,
  clearPending,
  exclusively,
  loadPending,
  moveToPerps,
  savePending,
  signPurchase,
  submitPurchase,
  type Purchase,
} from "@/lib/purchase";

const BLOCKED: Partial<Record<AccountMode, string>> = {
  [AccountMode.Missing]: "This address has no Hyperliquid account. Deposit first.",
  [AccountMode.Unsupported]: "Only unified and manual accounts are supported.",
};

function Balances({ state }: { state: AccountState }) {
  if (state.mode === AccountMode.Unified) return <div className="font-mono">unified · USDC: {fromMicro(state.spot)}</div>;
  if (state.mode === AccountMode.Manual)
    return (
      <div className="font-mono">
        manual · perps: {fromMicro(state.perps)} · spot: {fromMicro(state.spot)}
      </div>
    );
  return null;
}

export function PayerCard({ target, log }: { target: string; log: (line: string) => void }) {
  const { address, connector, isConnected, chainId } = useAccount();
  const { openConnectModal } = useConnectModal();
  const queryClient = useQueryClient();
  const [usd, setUsd] = useState("10");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Purchase>();
  const [canRestore, setCanRestore] = useState(false);
  const [askNetwork, setAskNetwork] = useState(false);
  const answerNetwork = useRef<(ok: boolean) => void>();

  const account = useQuery({
    queryKey: ["account", address],
    queryFn: () => fetchAccount(address!),
    enabled: !!address,
  });

  const getProvider = async () => {
    if (!connector) throw new AppError("Connect a wallet first.");
    return (await connector.getProvider()) as Provider;
  };

  useEffect(() => setPending(address && loadPending(address)), [address]);

  useEffect(() => {
    let current = true;
    setCanRestore(false);
    if (!isConnected || busy) return;
    getProvider()
      .then(needsChainRestore)
      .then((needed) => current && setCanRestore(needed))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [connector, isConnected, chainId, busy]);

  const confirmAddNetwork = () =>
    new Promise<boolean>((resolve) => {
      answerNetwork.current = resolve;
      setAskNetwork(true);
    });

  const replyNetwork = (ok: boolean) => {
    setAskNetwork(false);
    answerNetwork.current?.(ok);
  };

  const run = async (label: string, action: () => Promise<string>) => {
    setBusy(true);
    try {
      log(await exclusively(action));
    } catch (error) {
      log(`${label} failed: ${describeError(error)}`);
    } finally {
      setPending(address && loadPending(address));
      await queryClient.invalidateQueries();
      setBusy(false);
    }
  };

  const submit = async (purchase: Purchase, isResend = false) => {
    const { weight, destination } = purchase.request.action;
    if ((await submitPurchase(purchase, isResend)) === Outcome.Bought)
      return `Bought ${weight.toLocaleString()} requests for ${destination}.`;
    return "Hyperliquid did not confirm the purchase. Use Check again before buying more.";
  };

  const { credits, cost } = quote(usd);
  const state = account.data;
  const short = !!state && !BLOCKED[state.mode] && spendable(state) < cost;
  const ready = !!state && !BLOCKED[state.mode] && !short && credits > 0 && isAddress(target);

  const buy = () =>
    run("Buy", async () => {
      const owner = address as Address;
      if (loadPending(owner)) throw new AppError("An earlier purchase is still unconfirmed. Check it first.");
      const provider = await getProvider();
      const [fresh, targetExists] = await Promise.all([fetchAccount(owner), accountExists(target as Address)]);
      if (!targetExists) throw new AppError("The target address has no Hyperliquid account.");
      if (BLOCKED[fresh.mode]) throw new AppError(BLOCKED[fresh.mode]!);

      const funding = planFunding(fresh, cost);
      if (funding.kind === FundingKind.Short) throw new AppError("Not enough USDC in this account.");
      if (funding.kind === FundingKind.Move) {
        log(`Moving $${fromMicro(funding.amount)} from spot to perps. Confirm in your wallet.`);
        await moveToPerps(provider, owner, funding.amount);
      }

      log("Confirm the purchase in your wallet.");
      const purchase = await signPurchase(provider, owner, target as Address, credits, confirmAddNetwork);
      savePending(purchase);
      return submit(purchase);
    });

  if (!isConnected || !address)
    return (
      <Card>
        <CardHeader>
          <CardTitle>Payer</CardTitle>
          <CardDescription>not connected</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => openConnectModal?.()}>Connect Wallet</Button>
        </CardContent>
      </Card>
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payer</CardTitle>
        <CardDescription className="break-all font-mono">{address}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {account.isPending && <div className="font-mono">…</div>}
        {account.isError && <div className="text-destructive">{describeError(account.error)}</div>}
        {state && <Balances state={state} />}
        {state && BLOCKED[state.mode] && <div className="text-destructive">{BLOCKED[state.mode]}</div>}

        {pending ? (
          <div className="space-y-2">
            <p>
              A purchase of {pending.request.action.weight.toLocaleString()} requests for{" "}
              <span className="break-all font-mono">{pending.request.action.destination}</span> is unconfirmed. Dismiss it
              only after checking the target's credits.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => run("Check", () => submit(pending, true))}>
                Check again
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  clearPending(address);
                  setPending(undefined);
                }}
              >
                Dismiss
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span>USDC</span>
              <Input
                className="w-28"
                inputMode="decimal"
                aria-label="USDC amount"
                value={usd}
                onChange={(e) => setUsd(e.target.value)}
              />
              <span className="text-muted-foreground">= {credits.toLocaleString()} requests</span>
            </div>
            {short && <div className="text-destructive">Not enough USDC in this account.</div>}
            <Button disabled={busy || !ready} onClick={buy}>
              {busy ? "Working…" : `Buy ${credits.toLocaleString()} requests for $${fromMicro(cost)}`}
            </Button>
          </>
        )}

        {canRestore && (
          <div className="flex flex-wrap items-center gap-2">
            <span>Your wallet is still on the signing network.</span>
            <Button
              variant="outline"
              onClick={() =>
                getProvider()
                  .then(restoreChain)
                  .then(() => setCanRestore(false))
                  .catch((error) => log(`Switch back failed: ${describeError(error)}`))
              }
            >
              Switch back
            </Button>
          </div>
        )}
      </CardContent>
      <AddNetworkDialog open={askNetwork} onReply={replyNetwork} />
    </Card>
  );
}
