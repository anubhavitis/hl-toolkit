import type { Address } from "viem";
import { toMicro } from "@/lib/amounts";
import { info } from "@/lib/hl";

export enum AccountMode {
  Unified = "unified",
  Manual = "manual",
  Missing = "missing",
  Unsupported = "unsupported",
}

export type AccountState = { mode: AccountMode; perps: bigint; spot: bigint };

export enum FundingKind {
  Ready = "ready",
  Move = "move",
  Short = "short",
}

export type Funding = { kind: FundingKind.Ready | FundingKind.Short } | { kind: FundingKind.Move; amount: bigint };

export function toAccountMode(role: string, abstraction: string): AccountMode {
  if (role === "missing") return AccountMode.Missing;
  if (abstraction === "unifiedAccount") return AccountMode.Unified;
  if (abstraction === "disabled" || abstraction === "default") return AccountMode.Manual;
  return AccountMode.Unsupported;
}

export function spendable({ mode, perps, spot }: AccountState): bigint {
  if (mode === AccountMode.Unified) return spot;
  if (mode === AccountMode.Manual) return perps + spot;
  return 0n;
}

export function planFunding(state: AccountState, cost: bigint): Funding {
  if (spendable(state) < cost) return { kind: FundingKind.Short };
  if (state.mode === AccountMode.Manual && state.perps < cost)
    return { kind: FundingKind.Move, amount: cost - state.perps };
  return { kind: FundingKind.Ready };
}

const positive = (value: bigint) => (value > 0n ? value : 0n);

export async function fetchAccount(user: Address): Promise<AccountState> {
  const [role, abstraction, perps, spot] = await Promise.all([
    info.userRole({ user }),
    info.userAbstraction({ user }),
    info.clearinghouseState({ user }),
    info.spotClearinghouseState({ user }),
  ]);
  const usdc = spot.balances.find((b) => b.coin === "USDC");
  return {
    mode: toAccountMode(role.role, abstraction),
    perps: positive(toMicro(perps.withdrawable) ?? 0n),
    spot: positive((toMicro(usdc?.total ?? "0") ?? 0n) - (toMicro(usdc?.hold ?? "0") ?? 0n)),
  };
}

export async function accountExists(user: Address): Promise<boolean> {
  return (await info.userRole({ user })).role !== "missing";
}
