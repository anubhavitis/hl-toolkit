import { useCallback, useEffect, useState } from "react";
import {
  createWalletClient,
  custom,
  isAddress,
  type Address,
  type WalletClient,
} from "viem";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_TARGET,
  USDC_PER_REQUEST,
  info,
  moveSpotToPerps,
  reserveRequestWeight,
} from "@/lib/hl";
import { useInjectedWallets } from "@/lib/wallets";
import {
  RateLimitCheck,
  RateLimitStats,
  fetchRateLimit,
  type RateLimit,
} from "@/components/RateLimitCheck";

declare global {
  interface Window {
    ethereum?: any;
  }
}

export default function App() {
  const [wallet, setWallet] = useState<WalletClient>();
  const [account, setAccount] = useState<Address>();
  const [target, setTarget] = useState<string>(DEFAULT_TARGET);
  const [usd, setUsd] = useState("10");
  const [perps, setPerps] = useState<string>();
  const [spot, setSpot] = useState<string>();
  const [limit, setLimit] = useState<RateLimit>();
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const wallets = useInjectedWallets();

  const weight = Math.floor(Number(usd) / USDC_PER_REQUEST);
  const append = (line: string) =>
    setLog((l) => [`${new Date().toLocaleTimeString()}  ${line}`, ...l]);

  const validTarget = isAddress(target);

  const refresh = useCallback(async () => {
    setLimit(
      validTarget
        ? await fetchRateLimit(target)
        : undefined,
    );
    if (!account) return;
    const ch = await info<{ withdrawable: string }>({
      type: "clearinghouseState",
      user: account,
    });
    const sp = await info<{ balances: { coin: string; total: string }[] }>({
      type: "spotClearinghouseState",
      user: account,
    });
    setPerps(ch.withdrawable);
    setSpot(sp.balances.find((b) => b.coin === "USDC")?.total ?? "0");
  }, [account, target, validTarget]);

  useEffect(() => {
    refresh().catch((e) => append(`refresh failed: ${e.message}`));
  }, [refresh]);

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      const res = await fn();
      append(`${label}: ${JSON.stringify(res)}`);
      await refresh();
    } catch (e: any) {
      append(`${label} FAILED: ${e.shortMessage ?? e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const connect = (provider: any, name: string) =>
    run(`connect ${name}`, async () => {
      if (!provider) throw new Error("no injected wallet");
      const client = createWalletClient({ transport: custom(provider) });
      const [addr] = await client.requestAddresses();
      setWallet(client);
      setAccount(addr);
      return addr;
    });

  const buy = () =>
    run(`reserve ${weight} requests`, () =>
      reserveRequestWeight(wallet!, account!, weight, target as Address),
    );

  return (
    <div className="mx-auto max-w-xl p-6 space-y-4 text-sm">
      <RateLimitCheck />

      <Card>
        <CardHeader>
          <CardTitle>HL request budget top-up</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 font-mono">
          <Input
            className="mb-2 font-mono"
            value={target}
            onChange={(e) => setTarget(e.target.value.trim())}
          />
          <RateLimitStats limit={limit} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payer</CardTitle>
          <CardDescription className="font-mono break-all">
            {account ?? "not connected"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!account ? (
            <div className="flex flex-wrap gap-2">
              {wallets.length === 0 ? (
                <Button
                  disabled={busy}
                  onClick={() => connect(window.ethereum, "injected")}
                >
                  Connect wallet
                </Button>
              ) : (
                wallets.map((w) => (
                  <Button
                    key={w.info.uuid}
                    variant="outline"
                    disabled={busy}
                    onClick={() => connect(w.provider, w.info.name)}
                  >
                    <img src={w.info.icon} alt="" className="mr-2 h-4 w-4" />
                    {w.info.name}
                  </Button>
                ))
              )}
            </div>
          ) : (
            <>
              <div className="font-mono">
                perps withdrawable: {perps ?? "…"} · spot USDC: {spot ?? "…"}
              </div>
              <div className="flex items-center gap-2">
                <span>USDC</span>
                <Input
                  className="w-28"
                  value={usd}
                  onChange={(e) => setUsd(e.target.value)}
                />
                <span className="text-neutral-500">
                  = {weight.toLocaleString()} requests
                </span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    run(`move $${usd} spot→perps`, () =>
                      moveSpotToPerps(wallet!, account!, usd),
                    )
                  }
                >
                  1. Move ${usd} to perps
                </Button>
                <Button disabled={busy || !(weight > 0) || !validTarget} onClick={buy}>
                  2. Buy {weight.toLocaleString()} requests
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {log.length > 0 && (
        <pre className="whitespace-pre-wrap break-all rounded-md bg-neutral-100 p-3 text-xs">
          {log.join("\n")}
        </pre>
      )}
    </div>
  );
}
