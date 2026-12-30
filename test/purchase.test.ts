import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { ApiRequestError, HttpRequestError } from "@nktkas/hyperliquid";
import { info, transport } from "@/lib/hl";
import { Outcome, loadPending, matchesPurchase, savePending, submitPurchase, type Purchase } from "@/lib/purchase";
import { owner } from "./fake-wallet";

const nonce = 1798600000000;
const purchase: Purchase = {
  owner: owner.address,
  request: {
    action: { type: "reserveRequestWeight", weight: 100, destination: "0xe11a405e62cff89a4148a6d5c345be8646705b8d" },
    nonce,
    signature: { r: "0x1", s: "0x2", v: 27 },
    expiresAfter: nonce + 120_000,
  },
};
const entry = (weight: number, time: number) => ({ time, delta: { type: "reserveRequestWeight", weight } });
const ok = { status: "ok", response: { type: "default" } };
const refused = (response: string) => ({ status: "err", response });

const request = spyOn(transport, "request");
const ledger = spyOn(info, "userNonFundingLedgerUpdates");

beforeEach(() => {
  localStorage.clear();
  request.mockReset();
  ledger.mockReset();
  ledger.mockResolvedValue([] as never);
  savePending(purchase);
});
afterEach(() => localStorage.clear());

test("success clears the saved purchase", async () => {
  request.mockResolvedValue(ok);
  expect(await submitPurchase(purchase)).toBe(Outcome.Bought);
  expect(loadPending(owner.address)).toBeUndefined();
});

test("a clear refusal fails and is not resent", async () => {
  request.mockResolvedValue(refused("Insufficient balance"));
  await expect(submitPurchase(purchase)).rejects.toBeInstanceOf(ApiRequestError);
  expect(request).toHaveBeenCalledTimes(1);
  expect(loadPending(owner.address)).toBeUndefined();
});

test("a lost response resends the identical request", async () => {
  request.mockRejectedValueOnce(new HttpRequestError()).mockResolvedValueOnce(ok);
  expect(await submitPurchase(purchase)).toBe(Outcome.Bought);
  expect(request.mock.calls[0]).toEqual(request.mock.calls[1]);
});

test("a duplicate refusal counts as bought only when the ledger shows it", async () => {
  request.mockRejectedValueOnce(new HttpRequestError()).mockResolvedValue(refused("Invalid nonce: duplicate nonce"));
  ledger.mockResolvedValue([entry(100, nonce + 500)] as never);
  expect(await submitPurchase(purchase)).toBe(Outcome.Bought);
});

test("an unconfirmed purchase stays saved", async () => {
  request.mockResolvedValue(refused("Invalid nonce: duplicate nonce"));
  expect(await submitPurchase(purchase, true)).toBe(Outcome.Unknown);
  expect(loadPending(owner.address)).toEqual(purchase);
});

test("ledger matching checks size and time", () => {
  expect(matchesPurchase(entry(100, nonce + 1000), purchase)).toBe(true);
  expect(matchesPurchase(entry(99, nonce + 1000), purchase)).toBe(false);
  expect(matchesPurchase(entry(100, nonce - 60_000), purchase)).toBe(false);
});
