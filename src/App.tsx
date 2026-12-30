import { useCallback, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAddress, type Address } from "viem";
import { Activity, Tone, type Entry } from "@/components/activity";
import { AddressInput } from "@/components/address-input";
import { Navbar } from "@/components/navbar";
import { PayerCard } from "@/components/payer-card";
import { RequestMeter } from "@/components/request-meter";
import { quote } from "@/lib/amounts";
import { describeError } from "@/lib/errors";
import { DEFAULT_TARGET } from "@/lib/hl";
import { fetchRateLimit } from "@/lib/rate-limit";

export default function App() {
  const [target, setTarget] = useState<string>(DEFAULT_TARGET);
  const [usd, setUsd] = useState("10");
  const [entries, setEntries] = useState<Entry[]>([]);
  const nextId = useRef(0);
  const limit = useQuery({
    queryKey: ["rateLimit", target],
    queryFn: () => fetchRateLimit(target as Address),
    enabled: isAddress(target),
  });

  const log = useCallback((text: string, tone = Tone.Info) => {
    const entry = { id: nextId.current++, time: new Date().toLocaleTimeString(), text, tone };
    setEntries((all) => [entry, ...all]);
  }, []);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-xl space-y-10 px-5 pb-20 pt-28 text-sm">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight">Top up Hyperliquid requests</h1>
          <p className="text-muted-foreground">0.0005 USDC per request, paid from your connected account.</p>
        </header>

        <section className="space-y-10">
          <div className="space-y-8">
            <div className="space-y-1">
              <label htmlFor="target" className="text-muted-foreground">
                Address to top up
              </label>
              <AddressInput id="target" value={target} onChange={setTarget} />
            </div>
            {limit.isError ? (
              <p className="text-destructive">{describeError(limit.error)}</p>
            ) : (
              <RequestMeter limit={limit.data} loading={limit.isLoading} incoming={quote(usd).credits} />
            )}
          </div>
          <PayerCard target={target} usd={usd} onUsdChange={setUsd} log={log} />
        </section>

        {entries.length > 0 && <Activity entries={entries} />}
      </main>
    </>
  );
}
