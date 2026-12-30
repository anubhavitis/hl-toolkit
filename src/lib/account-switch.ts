import { ApiRequestError, ExchangeClient } from "@nktkas/hyperliquid";
import type { Address } from "viem";
import { AccountMode, fetchAccount, type AccountState } from "@/lib/account";
import { AppError, isRejection } from "@/lib/errors";
import { transport } from "@/lib/hl";
import { SignMethod, typedDataSigner, type Provider } from "@/lib/l1-signing";
import { load, remove, save } from "@/lib/storage";

const CHECKS = 5;
const CHECK_DELAY_MS = 1_000;

// Remembers that we made this account manual, so it can be switched back even after a refresh.
// Kept in memory too, because storage can be blocked.
const switched = new Set<string>();
const key = (owner: Address) => `return-to-unified:${owner.toLowerCase()}`;

export const mustReturnToUnified = (owner: Address) => switched.has(key(owner)) || load<boolean>(key(owner)) === true;

export function forgetReturn(owner: Address): void {
  switched.delete(key(owner));
  remove(key(owner));
}

function rememberReturn(owner: Address): void {
  switched.add(key(owner));
  save(key(owner), true);
}

async function setAbstraction(provider: Provider, owner: Address, abstraction: "disabled" | "unifiedAccount") {
  const wallet = typedDataSigner(provider, owner, SignMethod.V4);
  await new ExchangeClient({ transport, wallet: wallet as never }).userSetAbstraction({ user: owner, abstraction });
}

export async function switchToManual(provider: Provider, owner: Address): Promise<AccountState> {
  rememberReturn(owner);
  try {
    await setAbstraction(provider, owner, "disabled");
  } catch (error) {
    // Only a clear refusal proves nothing changed. A lost response may still have switched it.
    if (isRejection(error) || error instanceof ApiRequestError) forgetReturn(owner);
    throw error;
  }
  for (let check = 0; check < CHECKS; check++) {
    if (check > 0) await new Promise((resolve) => setTimeout(resolve, CHECK_DELAY_MS));
    const state = await fetchAccount(owner);
    if (state.mode === AccountMode.Manual) return state;
  }
  throw new AppError("Hyperliquid has not switched the account to manual yet. Try again in a minute.");
}

export async function returnToUnified(provider: Provider, owner: Address): Promise<void> {
  await setAbstraction(provider, owner, "unifiedAccount");
  forgetReturn(owner);
}
