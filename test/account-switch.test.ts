import { beforeEach, expect, spyOn, test } from "bun:test";
import { HttpRequestError } from "@nktkas/hyperliquid";
import { AccountMode } from "@/lib/account";
import { forgetReturn, mustReturnToUnified, returnToUnified, switchToManual } from "@/lib/account-switch";
import { describeError } from "@/lib/errors";
import { info, transport } from "@/lib/hl";
import { Kind, fakeWallet, owner } from "./fake-wallet";

const user = owner.address;
const ok = { status: "ok", response: { type: "default" } };
const request = spyOn(transport, "request");
const abstraction = spyOn(info, "userAbstraction");
spyOn(info, "userRole").mockResolvedValue({ role: "user" } as never);
spyOn(info, "clearinghouseState").mockResolvedValue({ withdrawable: "0" } as never);
spyOn(info, "spotClearinghouseState").mockResolvedValue({ balances: [{ coin: "USDC", total: "5", hold: "0" }] } as never);

beforeEach(() => {
  localStorage.clear();
  forgetReturn(user);
  request.mockReset();
  abstraction.mockReset();
});

test("switches to manual, remembers it, then returns to unified", async () => {
  request.mockResolvedValue(ok);
  abstraction.mockResolvedValue("disabled" as never);
  const { provider } = fakeWallet(Kind.MetaMask);
  expect((await switchToManual(provider, user)).mode).toBe(AccountMode.Manual);
  expect(mustReturnToUnified(user)).toBe(true);
  await returnToUnified(provider, user);
  expect(mustReturnToUnified(user)).toBe(false);
  const sent = request.mock.calls.map(([, payload]) => (payload as any).action);
  expect(sent.map((a) => [a.type, a.abstraction])).toEqual([
    ["userSetAbstraction", "disabled"],
    ["userSetAbstraction", "unifiedAccount"],
  ]);
});

test("a refusal because something is open changes nothing and is explained", async () => {
  request.mockResolvedValue({
    status: "err",
    response: "Cannot disable unified account with open positions, open orders, or active TWAP orders",
  });
  const error = await switchToManual(fakeWallet(Kind.Rabby).provider, user).catch((e) => e);
  expect(describeError(error)).toStartWith("Close your open positions and orders first.");
  expect(mustReturnToUnified(user)).toBe(false);
});

test("cancelling in the wallet changes nothing", async () => {
  const { provider } = fakeWallet(Kind.MetaMask, { reject: "eth_signTypedData_v4" });
  await expect(switchToManual(provider, user)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  expect(mustReturnToUnified(user)).toBe(false);
});

test("a lost response still remembers to switch back", async () => {
  request.mockRejectedValue(new HttpRequestError());
  await expect(switchToManual(fakeWallet(Kind.MetaMask).provider, user)).rejects.toThrow();
  expect(mustReturnToUnified(user)).toBe(true);
});

test("a failed return is remembered", async () => {
  request.mockResolvedValue(ok);
  abstraction.mockResolvedValue("disabled" as never);
  await switchToManual(fakeWallet(Kind.MetaMask).provider, user);
  await expect(returnToUnified(fakeWallet(Kind.MetaMask, { reject: "eth_signTypedData_v4" }).provider, user)).rejects.toThrow();
  expect(mustReturnToUnified(user)).toBe(true);
});
