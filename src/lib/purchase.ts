import { ApiRequestError, ExchangeClient } from "@nktkas/hyperliquid";
import { signL1Action, type Signature } from "@nktkas/hyperliquid/signing";
import type { Address } from "viem";
import { fromMicro } from "@/lib/amounts";
import { AppError } from "@/lib/errors";
import { info, transport } from "@/lib/hl";
import { SignMethod, signForL1, typedDataSigner, type Provider } from "@/lib/l1-signing";
import { load, remove, save } from "@/lib/storage";

const EXPIRY_MS = 120_000;
const SETTLE_MS = 10_000;
const SEND_ATTEMPTS = 3;
const RETRY_DELAY_MS = 2_000;
const LOCK = "hl-purchase";

type ReserveAction = { type: "reserveRequestWeight"; weight: number; destination: Address };

export type Purchase = {
  owner: Address;
  request: { action: ReserveAction; nonce: number; signature: Signature; expiresAfter: number };
};

export enum Outcome {
  Bought = "bought",
  Unknown = "unknown",
}

const key = (owner: Address) => `pending-purchase:${owner.toLowerCase()}`;
export const loadPending = (owner: Address) => load<Purchase>(key(owner));
export const clearPending = (owner: Address) => remove(key(owner));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function serverTime(user: Address): Promise<number> {
  return (await info.clearinghouseState({ user })).time;
}

export async function signPurchase(
  provider: Provider,
  owner: Address,
  target: Address,
  credits: number,
  confirmAddNetwork: () => Promise<boolean>,
): Promise<Purchase> {
  const action: ReserveAction = {
    type: "reserveRequestWeight",
    weight: credits,
    destination: target.toLowerCase() as Address,
  };
  return signForL1(provider, confirmAddNetwork, async (method) => {
    const nonce = await serverTime(owner);
    const expiresAfter = nonce + EXPIRY_MS;
    const wallet = typedDataSigner(provider, owner, method);
    const signature = await signL1Action({ wallet: wallet as never, action, nonce, expiresAfter });
    return { owner, request: { action, nonce, signature, expiresAfter } };
  });
}

async function send(purchase: Purchase): Promise<void> {
  const response = await transport.request<{ status: string; response: unknown }>("exchange", purchase.request);
  if (response.status !== "ok") throw new ApiRequestError(response, String(response.response));
}

type LedgerEntry = { time: number; delta: { type: string; weight?: number } };

export function matchesPurchase(entry: LedgerEntry, { request }: Purchase): boolean {
  return (
    entry.delta.type === "reserveRequestWeight" &&
    entry.delta.weight === request.action.weight &&
    entry.time >= request.nonce - SETTLE_MS &&
    entry.time <= request.expiresAfter + SETTLE_MS
  );
}

async function isInLedger(purchase: Purchase): Promise<boolean> {
  const entries = (await info.userNonFundingLedgerUpdates({
    user: purchase.owner,
    startTime: purchase.request.nonce - SETTLE_MS,
  })) as unknown as LedgerEntry[];
  return entries.some((entry) => matchesPurchase(entry, purchase));
}

// Resending the identical signed request is safe: Hyperliquid accepts a nonce only once.
export async function submitPurchase(purchase: Purchase, isResend = false): Promise<Outcome> {
  let mayHaveArrived = isResend;
  for (let attempt = 0; attempt < SEND_ATTEMPTS; attempt++) {
    if (attempt > 0) await wait(RETRY_DELAY_MS);
    try {
      await send(purchase);
      clearPending(purchase.owner);
      return Outcome.Bought;
    } catch (error) {
      if (!(error instanceof ApiRequestError)) {
        mayHaveArrived = true;
        continue;
      }
      if (!mayHaveArrived) {
        clearPending(purchase.owner);
        throw error;
      }
      break;
    }
  }
  if (await isInLedger(purchase).catch(() => false)) {
    clearPending(purchase.owner);
    return Outcome.Bought;
  }
  return Outcome.Unknown;
}

export async function moveToPerps(provider: Provider, owner: Address, amount: bigint): Promise<void> {
  const wallet = typedDataSigner(provider, owner, SignMethod.V4);
  await new ExchangeClient({ transport, wallet: wallet as never }).usdClassTransfer({
    amount: fromMicro(amount),
    toPerp: true,
  });
}

export function savePending(purchase: Purchase): void {
  save(key(purchase.owner), purchase);
}

// One purchase at a time across tabs. Older iOS has no locks; the UI's busy state still covers one tab.
export async function exclusively<T>(run: () => Promise<T>): Promise<T> {
  if (!navigator.locks) return run();
  return navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
    if (!lock) throw new AppError("Another tab is buying right now. Finish there first.");
    return run();
  }) as Promise<T>;
}
