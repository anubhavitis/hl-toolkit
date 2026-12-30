import { expect, test } from "bun:test";
import { ListedWallet, listedWallets } from "../src/lib/listed-wallets";

test("lists Rainbow inside its own phone browser without a project ID", () => {
  expect(listedWallets({ isPhone: true, injected: { isRainbow: true }, hasProjectId: false })).toEqual([ListedWallet.Rainbow]);
});

test("lists any other wallet app's phone browser", () => {
  expect(listedWallets({ isPhone: true, injected: {}, hasProjectId: true })).toEqual([ListedWallet.Injected]);
});

test("leaves desktop wallets to announce themselves", () => {
  expect(listedWallets({ isPhone: false, injected: {}, hasProjectId: false })).toEqual([]);
});

test("offers Rainbow by QR or app link when there is a project ID", () => {
  expect(listedWallets({ isPhone: false, hasProjectId: true })).toEqual([ListedWallet.Rainbow]);
  expect(listedWallets({ isPhone: true, hasProjectId: true })).toEqual([ListedWallet.Rainbow]);
});
