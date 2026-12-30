export const MICRO_PER_CREDIT = 500n;

// Truncates past 6 decimals, so a balance is never overstated.
export function toMicro(value: string): bigint | undefined {
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(value.trim());
  if (!match || (!match[2] && !match[3])) return undefined;
  const micro = BigInt(match[2] || "0") * 1_000_000n + BigInt((match[3] ?? "").slice(0, 6).padEnd(6, "0"));
  return match[1] ? -micro : micro;
}

export function fromMicro(micro: bigint): string {
  const sign = micro < 0n ? "-" : "";
  const abs = micro < 0n ? -micro : micro;
  const fraction = (abs % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return `${sign}${abs / 1_000_000n}${fraction && `.${fraction}`}`;
}

export function quote(usd: string): { credits: number; cost: bigint } {
  const micro = toMicro(usd) ?? 0n;
  const credits = micro > 0n ? micro / MICRO_PER_CREDIT : 0n;
  return { credits: Number(credits), cost: credits * MICRO_PER_CREDIT };
}

// What the amount field accepts while typing: digits and up to 6 decimals, never negative.
export const isAmount = (text: string) => /^\d{0,7}(\.\d{0,6})?$/.test(text);

export function stepAmount(usd: string, dollars: number): string {
  const next = (toMicro(usd) ?? 0n) + BigInt(dollars) * 1_000_000n;
  const text = fromMicro(next > 0n ? next : 0n);
  return isAmount(text) ? text : usd;
}
