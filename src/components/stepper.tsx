import { Check, X } from "lucide-react";
import { StepKind, StepStatus, type Progress } from "@/lib/progress";
import { cn } from "@/lib/utils";

const LABELS: Record<StepKind, string> = {
  [StepKind.ToManual]: "To manual",
  [StepKind.Move]: "Move USDC",
  [StepKind.Buy]: "Buy",
  [StepKind.ToUnified]: "To unified",
};

const DOTS: Record<StepStatus, string> = {
  [StepStatus.Todo]: "bg-muted",
  [StepStatus.Active]: "bg-primary/20 ring-1 ring-primary/50",
  [StepStatus.Done]: "bg-primary/20 text-primary",
  [StepStatus.Failed]: "bg-destructive/15 text-destructive",
};

function Dot({ status }: { status: StepStatus }) {
  return (
    <span
      className={cn(
        "relative flex h-5 w-5 items-center justify-center rounded-full transition-colors duration-300",
        DOTS[status],
      )}
    >
      {status === StepStatus.Active && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />}
      {status === StepStatus.Done && <Check className="h-3 w-3 animate-pop" />}
      {status === StepStatus.Failed && <X className="h-3 w-3 animate-pop" />}
    </span>
  );
}

export function Stepper({ progress: { steps, results, needsWallet } }: { progress: Progress }) {
  return (
    <div className="animate-enter space-y-4 pt-2">
      {steps.length > 0 && (
        <ol aria-label="Progress" className="flex">
          {steps.map(({ kind, status }, i) => (
            <li
              key={kind}
              aria-current={status === StepStatus.Active ? "step" : undefined}
              className="relative flex flex-1 flex-col items-center gap-2 text-xs"
            >
              {i > 0 && (
                <span
                  className={cn(
                    "absolute right-1/2 top-2.5 mr-4 h-px w-[calc(100%-2rem)] transition-colors duration-300",
                    status === StepStatus.Todo ? "bg-border" : "bg-primary/40",
                  )}
                />
              )}
              <Dot status={status} />
              <span className={cn(status === StepStatus.Active ? "text-foreground" : "text-muted-foreground")}>
                {LABELS[kind]}
                {status === StepStatus.Failed && <span className="sr-only"> failed</span>}
                {status === StepStatus.Done && <span className="sr-only"> done</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div aria-live="polite" className="space-y-1 text-center">
        {results.map(({ ok, text }) => (
          <p key={text} className={cn("animate-enter [overflow-wrap:anywhere]", !ok && "text-destructive")}>
            {text}
          </p>
        ))}
        {steps.some(({ status }) => status === StepStatus.Active) && (
          <p className="text-muted-foreground">{needsWallet ? "Confirm in your wallet." : "Waiting for Hyperliquid."}</p>
        )}
      </div>
    </div>
  );
}
