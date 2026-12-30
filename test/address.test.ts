import { expect, test } from "bun:test";
import { isAddress } from "viem";
import { addressError, normalizeAddress } from "@/lib/address";

const ADDRESS = "0xe11A405e62Cff89A4148a6D5c345BE8646705b8d";

test("uppercase and lowercase addresses are accepted, and checksums are kept", () => {
  for (const text of [ADDRESS, ` ${ADDRESS}\n`, ADDRESS.toLowerCase(), ADDRESS.toUpperCase()])
    expect(isAddress(normalizeAddress(text))).toBe(true);
  expect(normalizeAddress(ADDRESS)).toBe(ADDRESS);
});

test("a mixed-case typo is still refused", () => {
  const typo = normalizeAddress(ADDRESS.replace("405e", "406e"));
  expect(isAddress(typo)).toBe(false);
  expect(addressError(typo)).toContain("typo");
  expect(addressError("0x12")).toContain("full");
  expect(addressError("")).toBeUndefined();
});
