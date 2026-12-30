import type { KeyboardEvent, ReactNode } from "react";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { isAmount, stepAmount } from "@/lib/amounts";
import { useHoldRepeat } from "@/lib/use-hold-repeat";

type AmountBarProps = { usd: string; onChange: (usd: string) => void; children: ReactNode };

const STEPS = [
  { by: 1, key: "ArrowUp", label: "Add $1", Icon: ChevronUp },
  { by: -1, key: "ArrowDown", label: "Remove $1", Icon: ChevronDown },
];

type StepButtonProps = { label: string; Icon: LucideIcon; disabled: boolean; onStep: () => boolean };

function StepButton({ label, Icon, disabled, onStep }: StepButtonProps) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      className="flex h-5 w-7 touch-none select-none items-center justify-center rounded transition-colors hover:text-primary disabled:opacity-30"
      disabled={disabled}
      {...useHoldRepeat(onStep)}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

export function AmountBar({ usd, onChange, children }: AmountBarProps) {
  const step = (dollars: number) => {
    const next = stepAmount(usd, dollars);
    onChange(next);
    return next !== usd;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const pressed = STEPS.find(({ key }) => key === event.key);
    if (!pressed) return;
    event.preventDefault();
    step(pressed.by);
  };

  return (
    <div className="flex items-center gap-1 rounded-full bg-muted p-1 pl-5 ring-primary/40 transition-shadow focus-within:ring-1">
      <label htmlFor="usd" className="text-lg text-muted-foreground">
        $
      </label>
      <input
        id="usd"
        role="spinbutton"
        aria-label="Amount in USDC"
        aria-valuemin={0}
        aria-valuenow={Number(usd) || 0}
        className="w-full min-w-0 flex-1 bg-transparent text-lg font-medium tabular-nums outline-none placeholder:text-muted-foreground"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={usd}
        onChange={(e) => isAmount(e.target.value) && onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="mr-2 flex shrink-0 flex-col text-muted-foreground">
        {STEPS.map(({ by, label, Icon }) => (
          <StepButton key={by} label={label} Icon={Icon} disabled={by < 0 && !Number(usd)} onStep={() => step(by)} />
        ))}
      </div>
      {children}
    </div>
  );
}
