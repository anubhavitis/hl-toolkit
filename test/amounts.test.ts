import { expect, test } from "bun:test";
import { fromMicro, isAmount, quote, stepAmount, toMicro } from "@/lib/amounts";

test("quote keeps every credit the old float maths lost", () => {
  expect(quote("0.0215").credits).toBe(43);
  for (let n = 1; n <= 20_000; n++) expect(quote(fromMicro(BigInt(n) * 500n)).credits).toBe(n);
});

test("quote charges only for whole credits", () => {
  expect(quote("0.0009")).toEqual({ credits: 1, cost: 500n });
  expect(quote("10")).toEqual({ credits: 20_000, cost: 10_000_000n });
});

test("quote ignores invalid input", () => {
  for (const bad of ["", ".", "abc", "-1", "1e3", "0"]) expect(quote(bad).credits).toBe(0);
});

test("micro conversion truncates and round-trips", () => {
  expect(toMicro("3939.98190999")).toBe(3_939_981_909n);
  expect(toMicro("-0.5")).toBe(-500_000n);
  expect(fromMicro(500n)).toBe("0.0005");
  expect(fromMicro(1_500_000n)).toBe("1.5");
  expect(fromMicro(0n)).toBe("0");
});

test("the amount field takes only non-negative numbers", () => {
  for (const ok of ["", "0", "10", "0.05", "1.", ".5"]) expect(isAmount(ok)).toBe(true);
  for (const bad of ["-1", "1e3", "abc", "1.2.3", "$5", "1,000", "0.1234567", "12345678"]) expect(isAmount(bad)).toBe(false);
});

test("stepping moves by a dollar and stops at zero", () => {
  expect(stepAmount("10", 1)).toBe("11");
  expect(stepAmount("0.05", 1)).toBe("1.05");
  expect(stepAmount("0.05", -1)).toBe("0");
  expect(stepAmount("", -1)).toBe("0");
  expect(stepAmount("9999999", 1)).toBe("9999999");
});
