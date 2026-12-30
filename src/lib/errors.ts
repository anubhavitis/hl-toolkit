export class AppError extends Error {}

type ErrorLike = { code?: unknown; message?: unknown; details?: unknown; cause?: unknown; data?: { originalError?: unknown } };

// Wallets and the SDK nest the useful error at different depths.
export function errorChain(error: unknown): ErrorLike[] {
  const chain: ErrorLike[] = [];
  let current = error as ErrorLike | undefined;
  while (current && typeof current === "object" && !chain.includes(current)) {
    chain.push(current);
    current = (current.cause ?? current.data?.originalError) as ErrorLike | undefined;
  }
  return chain;
}

const text = (e: ErrorLike) => `${e.message ?? ""} ${e.details ?? ""}`;

export const hasCode = (error: unknown, code: number) => errorChain(error).some((e) => e.code === code);

export const hasText = (error: unknown, pattern: RegExp) => errorChain(error).some((e) => pattern.test(text(e)));

export const isRejection = (error: unknown) =>
  hasCode(error, 4001) || hasText(error, /user rejected|user denied|cancell?ed by the user/i);

const FRIENDLY: [RegExp, string][] = [
  [
    /cannot disable unified account/i,
    "Close your open positions and orders first. Hyperliquid can't switch a unified account while any are open.",
  ],
  [/insufficient/i, "Not enough USDC in this account."],
  [/must deposit before performing actions/i, "This address has no Hyperliquid account. Deposit first."],
  [/too many cumulative requests/i, "This address is rate limited by Hyperliquid. Wait 10 seconds and try again."],
  [/expired/i, "The purchase expired before it was sent. Try again."],
  [/failed to fetch|networkerror|load failed|timed? ?out/i, "Could not reach Hyperliquid. Check your connection."],
];

export function describeError(error: unknown): string {
  if (error instanceof AppError) return error.message;
  if (isRejection(error)) return "Cancelled in wallet.";
  const chain = errorChain(error);
  const raw = String(chain[chain.length - 1]?.message ?? error);
  const friendly = FRIENDLY.find(([pattern]) => hasText(error, pattern))?.[1];
  return friendly ? `${friendly} (${raw})` : raw;
}
