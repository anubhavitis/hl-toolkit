import { useEffect, useRef, useState } from "react";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { isAddress, type Address } from "viem";
import { useAccount } from "wagmi";
import { Tone } from "@/components/activity";
import { AddNetworkDialog } from "@/components/add-network-dialog";
import { AmountBar } from "@/components/amount-bar";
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

type Result = { text: string; tone: Tone };

type PayerCardProps = {
  target: string;
  usd: string;
  onUsdChange: (usd: string) => void;
  log: (text: string, tone?: Tone) => void;
};

export function PayerCard({ target, usd, onUsdChange, log }: PayerCardProps) {
  const { address, connector, isConnected, chainId } = useAccount();
  const { openConnectModal } = useConnectModal();
  const queryClient = useQueryClient();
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

  const run = async (label: string, action: () => Promise<Result>) => {
    setBusy(true);
    try {
      const { text, tone } = await exclusively(action);
      log(text, tone);
    } catch (error) {
      log(`${label} failed: ${describeError(error)}`, Tone.Error);
    } finally {
      setPending(address && loadPending(address));
      await queryClient.invalidateQueries();
      setBusy(false);
    }
  };

  const submit = async (purchase: Purchase, isResend = false): Promise<Result> => {
    const { weight, destination } = purchase.request.action;
    if ((await submitPurchase(purchase, isResend)) === Outcome.Bought)
      return { text: `Bought ${weight.toLocaleString()} requests for ${destination}.`, tone: Tone.Success };
    return {
      text: "Hyperliquid did not confirm the purchase. Use Check again before buying more.",
      tone: Tone.Error,
    };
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
          <AmountBar usd={usd} onChange={onUsdChange}>
            <Button className="shrink-0 tabular-nums" disabled={busy || !ready} onClick={buy}>
              {busy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}
              {busy ? "Working…" : `Buy ${credits.toLocaleString()} requests`}
            </Button>
          </AmountBar>
          {short && <p className="animate-enter text-destructive">Not enough USDC in this account.</p>}
        </>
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
                .catch((error) => log(`Switch back failed: ${describeError(error)}`, Tone.Error))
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
