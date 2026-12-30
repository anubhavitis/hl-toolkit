import { Check, CircleDot, X } from "lucide-react";
import { cn } from "@/lib/utils";

export enum Tone {
  Info = "info",
  Success = "success",
  Error = "error",
}

export type Entry = { id: number; time: string; text: string; tone: Tone };

const ICONS = { [Tone.Info]: CircleDot, [Tone.Success]: Check, [Tone.Error]: X };
const COLORS = {
  [Tone.Info]: "text-muted-foreground",
  [Tone.Success]: "text-primary",
  [Tone.Error]: "text-destructive",
};

const showAddresses = (text: string) =>
  text.split(/(0x[0-9a-fA-F]{40})/).map((part, i) => (i % 2 ? <span key={i} className="uppercase">{part}</span> : part));

export function Activity({ entries }: { entries: Entry[] }) {
  return (
    <ol aria-label="Activity" aria-live="polite" className="space-y-3">
      {entries.map(({ id, time, text, tone }) => {
        const Icon = ICONS[tone];
        return (
          <li key={id} className="flex animate-enter gap-3">
            <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", COLORS[tone])} />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{showAddresses(text)}</span>
            <time className="shrink-0 tabular-nums text-muted-foreground">{time}</time>
          </li>
        );
      })}
    </ol>
  );
}
