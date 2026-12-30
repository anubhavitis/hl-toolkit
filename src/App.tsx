import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isAddress, type Address } from "viem";
import { Navbar } from "@/components/navbar";
import { PayerCard } from "@/components/payer-card";
import { RateLimitCheck, RateLimitStats, fetchRateLimit } from "@/components/RateLimitCheck";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { describeError } from "@/lib/errors";
import { DEFAULT_TARGET } from "@/lib/hl";

export default function App() {
  const [target, setTarget] = useState<string>(DEFAULT_TARGET);
  const [lines, setLines] = useState<string[]>([]);
  const limit = useQuery({
    queryKey: ["rateLimit", target],
    queryFn: () => fetchRateLimit(target as Address),
    enabled: isAddress(target),
  });

  const log = useCallback(
    (line: string) => setLines((l) => [`${new Date().toLocaleTimeString()}  ${line}`, ...l]),
    [],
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
            aria-label="Target address"
            value={target}
            onChange={(e) => setTarget(e.target.value.trim())}
          />
          {limit.isError ? (
            <div className="text-destructive">{describeError(limit.error)}</div>
          ) : (
            <RateLimitStats limit={limit.data} />
          )}
        </CardContent>
      </Card>

      <PayerCard target={target} log={log} />

      {lines.length > 0 && (
        <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">{lines.join("\n")}</pre>
      )}
    </div>
  );
}
