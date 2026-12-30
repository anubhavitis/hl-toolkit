import { useEffect, useState } from "react";
import { available, type RateLimit } from "@/lib/rate-limit";
import { useCountUp } from "@/lib/use-count-up";
import { cn } from "@/lib/utils";

function Segment({ share, className }: { share: number; className: string }) {
  return (
    <div
      className={cn("h-full transition-[width] duration-700 ease-out-expo", className)}
      style={{ width: `${share * 100}%` }}
    />
  );
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="font-medium tabular-nums">{value}</dd>
  </div>
);

type RequestMeterProps = { limit?: RateLimit; loading: boolean; incoming: number };

export function RequestMeter({ limit, loading, incoming }: RequestMeterProps) {
  const left = limit ? available(limit) : 0;
  const shown = useCountUp(left);
  // Starts empty so the bar fills on first load.
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    if (!limit) return;
    const frame = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(frame);
  }, [limit]);

  const used = limit?.nRequestsUsed ?? 0;
  const total = Math.max(1, used + Math.max(0, left) + incoming);
  const share = (n: number) => (filled ? Math.max(0, n) / total : 0);

  return (
    <div className={cn("space-y-4", loading && "animate-pulse")}>
      <div>
        <p className="text-muted-foreground">Requests left</p>
        <p
          className={cn(
            "text-3xl font-semibold leading-tight tracking-tight tabular-nums",
            left < 0 && "text-destructive",
          )}
        >
          {limit ? shown.toLocaleString() : "–"}
        </p>
      </div>

      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <Segment share={share(used)} className="bg-muted-foreground/40" />
        <Segment share={share(left)} className="bg-primary" />
        <Segment share={share(incoming)} className="bg-primary/35" />
      </div>

      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <Fact label="Used" value={limit ? `${used.toLocaleString()} of ${limit.nRequestsCap.toLocaleString()}` : "–"} />
        <Fact label="Surplus" value={limit ? limit.nRequestsSurplus.toLocaleString() : "–"} />
        <Fact label="Volume traded" value={limit ? `$${Math.round(Number(limit.cumVlm)).toLocaleString()}` : "–"} />
        {incoming > 0 && (
          <div className="animate-pop">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-primary/35" />
              You'd add
            </dt>
            <dd className="font-medium tabular-nums">+{incoming.toLocaleString()}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
