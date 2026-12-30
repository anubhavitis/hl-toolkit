import { useEffect, useRef, useState } from "react";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import { isAddress, type Address } from "viem";
import { useAccount } from "wagmi";
import { AddNetworkDialog } from "@/components/add-network-dialog";
import { AmountBar } from "@/components/amount-bar";
import { Stepper } from "@/components/stepper";
import { Button } from "@/components/ui/button";
import {
  AccountMode,
  FundingKind,
  accountExists,
  fetchAccount,
  planFunding,
  spendable,
  type AccountState,
} from "@/lib/account";
import { forgetReturn, mustReturnToUnified, returnToUnified, switchToManual } from "@/lib/account-switch";
import { fromMicro, quote } from "@/lib/amounts";
import { AppError, describeError } from "@/lib/errors";
import { needsChainRestore, restoreChain, type Provider } from "@/lib/l1-signing";
import { StepKind, begin, plan, settle, type Progress, type Result } from "@/lib/progress";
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

const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`.toUpperCase();
const SECTION = "space-y-6";

const BLOCKED: Partial<Record<AccountMode, string>> = {
  [AccountMode.Missing]: "This address has no Hyperliquid account. Deposit first.",
  [AccountMode.Unsupported]: "Only unified and manual accounts are supported.",
};

const Balance = ({ label, amount }: { label: string; amount: bigint }) => (
  <span className="tabular-nums">
    <span className="text-muted-foreground">{label}</span> <span className="font-medium">${fromMicro(amount)}</span>
  </span>
);

function Balances({ state }: { state: AccountState }) {
  if (state.mode !== AccountMode.Unified && state.mode !== AccountMode.Manual) return null;
  const unified = state.mode === AccountMode.Unified;
  return (
    <div className="flex animate-enter flex-wrap justify-between gap-x-4 gap-y-1">
      <span className="font-medium">{unified ? "Unified account" : "Manual account"}</span>
      <span className="flex gap-4">
        {!unified && <Balance label="Perps" amount={state.perps} />}
        <Balance label={unified ? "USDC" : "Spot"} amount={state.spot} />
      </span>
    </div>
  );
}

type PayerCardProps = {
  target: string;
  usd: string;
  onUsdChange: (usd: string) => void;
};

export function PayerCard({ target, usd, onUsdChange }: PayerCardProps) {
  const { address, connector, isConnected, chainId } = useAccount();
  const { openConnectModal } = useConnectModal();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Purchase>();
  const [canRestore, setCanRestore] = useState(false);
  const [progress, setProgress] = useState<Progress>();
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

  useEffect(() => {
    setPending(address && loadPending(address));
    setProgress(undefined);
  }, [address]);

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

  const mode = account.data?.mode;
  useEffect(() => {
    if (address && !busy && !account.isError && mode === AccountMode.Unified) forgetReturn(address);
  }, [address, busy, account.isError, mode]);

  const confirmAddNetwork = () =>
    new Promise<boolean>((resolve) => {
      answerNetwork.current = resolve;
      setAskNetwork(true);
    });

  const replyNetwork = (ok: boolean) => {
    setAskNetwork(false);
    answerNetwork.current?.(ok);
  };

  const start = (kind: StepKind, needsWallet = true) => setProgress((p) => p && begin(p, kind, needsWallet));
  const report = (result: Result) => setProgress((p) => settle(p ?? plan([]), result));

  const run = async (label: string, action: () => Promise<Result>) => {
    setBusy(true);
    setProgress(undefined);
    try {
      report(await exclusively(action));
    } catch (error) {
      report({ ok: false, text: `${label} failed: ${describeError(error)}` });
    } finally {
      setPending(address && loadPending(address));
      await queryClient.invalidateQueries();
      setBusy(false);
    }
  };

  const submit = async (purchase: Purchase, isResend = false): Promise<Result> => {
    const { weight, destination } = purchase.request.action;
    if ((await submitPurchase(purchase, isResend)) === Outcome.Bought)
      return { ok: true, text: `Bought ${weight.toLocaleString()} requests for ${shortAddress(destination)}.` };
    return {
      ok: false,
      text: "Hyperliquid did not confirm the purchase. Use Check again before buying more.",
    };
  };

  const switchBack = async (provider: Provider, owner: Address): Promise<Result> => {
    start(StepKind.ToUnified);
    try {
      await returnToUnified(provider, owner);
      return { ok: true };
    } catch (error) {
      return { ok: false, text: `Your account is still manual: ${describeError(error)}` };
    }
  };

  // Whatever happened to the purchase, an account we made manual goes back to unified.
  // An unconfirmed purchase waits, since it still needs the perps balance.
  const thenSwitchBack = async (label: string, provider: Provider, owner: Address, action: () => Promise<Result>) => {
    const needed = () => mustReturnToUnified(owner) && !loadPending(owner);
    let result: Result;
    try {
      result = await action();
    } catch (error) {
      if (!needed()) throw error;
      result = { ok: false, text: `${label} failed: ${describeError(error)}` };
    }
    if (!needed()) return result;
    report(result);
    return switchBack(provider, owner);
  };

  const checkAgain = (purchase: Purchase) =>
    run("Check", async () => {
      setProgress(plan(mustReturnToUnified(purchase.owner) ? [StepKind.Buy, StepKind.ToUnified] : [StepKind.Buy]));
      start(StepKind.Buy, false);
      return thenSwitchBack("Check", await getProvider(), purchase.owner, () => submit(purchase, true));
    });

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

      if (spendable(fresh) < cost) throw new AppError("Not enough USDC in this account.");

      const isUnified = fresh.mode === AccountMode.Unified;
      const needsMove = isUnified || planFunding(fresh, cost).kind === FundingKind.Move;
      setProgress(
        plan([
          ...(isUnified ? [StepKind.ToManual] : []),
          ...(needsMove ? [StepKind.Move] : []),
          StepKind.Buy,
          ...(isUnified || mustReturnToUnified(owner) ? [StepKind.ToUnified] : []),
        ]),
      );

      return thenSwitchBack("Buy", provider, owner, async () => {
        let payer = fresh;
        if (isUnified) {
          start(StepKind.ToManual);
          payer = await switchToManual(provider, owner);
        }

        const funding = planFunding(payer, cost);
        if (funding.kind === FundingKind.Short) throw new AppError("Not enough USDC in this account.");
        if (funding.kind === FundingKind.Move) {
          start(StepKind.Move);
          await moveToPerps(provider, owner, funding.amount);
        }

        start(StepKind.Buy);
        const purchase = await signPurchase(provider, owner, target as Address, credits, confirmAddNetwork);
        savePending(purchase);
        start(StepKind.Buy, false);
        return submit(purchase);
      });
    });

  if (!isConnected || !address)
    return (
      <div className={SECTION}>
        <AmountBar usd={usd} onChange={onUsdChange}>
          <Button className="shrink-0" onClick={() => openConnectModal?.()}>
            Connect to buy
          </Button>
        </AmountBar>
      </div>
    );

  return (
    <div className={SECTION}>
      {account.isPending && <div className="h-5 w-40 animate-pulse rounded-full bg-muted" />}
      {account.isError && <p className="text-destructive">{describeError(account.error)}</p>}
      {state && <Balances state={state} />}
      {state && BLOCKED[state.mode] && <p className="text-destructive">{BLOCKED[state.mode]}</p>}

      {pending ? (
        <div className="animate-enter space-y-4">
          <p>
            A purchase of {pending.request.action.weight.toLocaleString()} requests for{" "}
            <span className="break-all font-mono uppercase">{pending.request.action.destination}</span> is unconfirmed.
            Dismiss it only after checking the target's credits.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => checkAgain(pending)}>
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
          <AmountBar usd={usd} onChange={onUsdChange}>
            <Button className="shrink-0 tabular-nums" disabled={busy || !ready} onClick={buy}>
              {busy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {busy ? "Working…" : `Buy ${credits.toLocaleString()} requests`}
            </Button>
          </AmountBar>
          {short && <p className="animate-enter text-destructive">Not enough USDC in this account.</p>}
          {mode === AccountMode.Unified && !busy && (
            <div role="note" className="flex animate-enter gap-3 rounded-2xl bg-warning/10 p-4">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <p>
                Hyperliquid doesn't take this payment from unified accounts. When you buy, your account is switched to
                manual, then back to unified once it's done. You'll confirm 4 times in your wallet. Close any open positions
                and orders first.
              </p>
            </div>
          )}
        </>
      )}

      {progress && <Stepper progress={progress} />}

      {!busy && !pending && mode === AccountMode.Manual && mustReturnToUnified(address) && (
        <div className="flex animate-enter flex-wrap items-center justify-between gap-2">
          <span>Your account is still in manual mode.</span>
          <Button
            variant="outline"
            onClick={() => 
              run("Switch back", async () => {
                setProgress(plan([StepKind.ToUnified]));
                return switchBack(await getProvider(), address);
              })
            }
          >
            Switch back to unified
          </Button>
        </div>
      )}

      {canRestore && (
        <div className="flex animate-enter flex-wrap items-center justify-between gap-2">
          <span>Your wallet is still on the signing network.</span>
          <Button
            variant="outline"
            onClick={() =>
              getProvider()
                .then(restoreChain)
                .then(() => setCanRestore(false))
                .catch((error) => report({ ok: false, text: `Switch back failed: ${describeError(error)}` }))
            }
          >
            Switch back
          </Button>
        </div>
      )}
      <AddNetworkDialog open={askNetwork} onReply={replyNetwork} />
    </div>
  );
}
