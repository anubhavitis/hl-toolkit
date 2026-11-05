import { useCallback, useEffect, useState } from "react";
import { isAddress, type Address } from "viem";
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
import { useWallet } from "@/lib/wallet-context";
import { Navbar } from "@/components/navbar";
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
  const { wallet, account, error, setDialogOpen } = useWallet();
  const [target, setTarget] = useState<string>(DEFAULT_TARGET);
  const [usd, setUsd] = useState("10");
  const [perps, setPerps] = useState<string>();
  const [spot, setSpot] = useState<string>();
  const [limit, setLimit] = useState<RateLimit>();
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);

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
    if (error) append(error);
  }, [error]);

  useEffect(() => {
    if (account) append(`connected ${account}`);
  }, [account]);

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

  const buy = () =>
    run(`reserve ${weight} requests`, () =>
      reserveRequestWeight(wallet!, account!, weight, target as Address),
    );

  return (
    <div className="mx-auto max-w-xl p-6 pt-20 space-y-4 text-sm">
      <Navbar />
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
            <Button onClick={() => setDialogOpen(true)}>Connect Wallet</Button>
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
                <span className="text-muted-foreground">
                  = {weight.toLocaleString()} requests
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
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
        <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">
          {log.join("\n")}
        </pre>
      )}
    </div>
  );
}
