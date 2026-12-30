import { useState } from "react";
import { isAddress, type Address } from "viem";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { info } from "@/lib/hl";

export type RateLimit = {
  cumVlm: string;
  nRequestsUsed: number;
  nRequestsCap: number;
  nRequestsSurplus: number;
};

export const fetchRateLimit = (user: Address): Promise<RateLimit> => info.userRateLimit({ user });

export function RateLimitStats({ limit }: { limit?: RateLimit }) {
  if (!limit) return <div>…</div>;
  const available =
    limit.nRequestsCap - limit.nRequestsUsed + limit.nRequestsSurplus;
  return (
    <>
      <div>
        used / cap: {limit.nRequestsUsed} / {limit.nRequestsCap}
      </div>
      <div>surplus: {limit.nRequestsSurplus}</div>
      <div>available: {available}</div>
      <div>cumVlm: {limit.cumVlm}</div>
    </>
  );
}

export function RateLimitCheck() {
  const [address, setAddress] = useState("");
  const [limit, setLimit] = useState<RateLimit>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const check = async () => {
    if (!isAddress(address)) return;
    setBusy(true);
    setError(undefined);
    try {
      setLimit(await fetchRateLimit(address));
    } catch (e: any) {
      setLimit(undefined);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Check request cap</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 font-mono">
        <div className="mb-2 flex gap-2">
          <Input
            placeholder="0x…"
            value={address}
            onChange={(e) => setAddress(e.target.value.trim())}
            onKeyDown={(e) => e.key === "Enter" && check()}
          />
          <Button disabled={busy || !isAddress(address)} onClick={check}>
            Check
          </Button>
        </div>
        {error && <div className="text-destructive">{error}</div>}
        {limit && <RateLimitStats limit={limit} />}
      </CardContent>
    </Card>
  );
}
