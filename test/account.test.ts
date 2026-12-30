import { expect, test } from "bun:test";
import { AccountMode, FundingKind, planFunding, spendable, toAccountMode } from "@/lib/account";

test("account modes", () => {
  expect(toAccountMode("user", "unifiedAccount")).toBe(AccountMode.Unified);
  expect(toAccountMode("user", "disabled")).toBe(AccountMode.Manual);
  expect(toAccountMode("user", "default")).toBe(AccountMode.Manual);
  expect(toAccountMode("missing", "default")).toBe(AccountMode.Missing);
  for (const other of ["portfolioMargin", "dexAbstraction", "somethingNew"])
    expect(toAccountMode("user", other)).toBe(AccountMode.Unsupported);
});

test("unified never moves funds", () => {
  const unified = { mode: AccountMode.Unified, perps: 0n, spot: 100n };
  expect(planFunding(unified, 100n)).toEqual({ kind: FundingKind.Ready });
  expect(planFunding(unified, 101n)).toEqual({ kind: FundingKind.Short });
});

test("manual moves only the shortfall", () => {
  const manual = { mode: AccountMode.Manual, perps: 30n, spot: 100n };
  expect(planFunding(manual, 30n)).toEqual({ kind: FundingKind.Ready });
  expect(planFunding(manual, 50n)).toEqual({ kind: FundingKind.Move, amount: 20n });
  expect(planFunding(manual, 131n)).toEqual({ kind: FundingKind.Short });
});

test("unsupported accounts can spend nothing", () => {
  expect(spendable({ mode: AccountMode.Unsupported, perps: 5n, spot: 5n })).toBe(0n);
});
