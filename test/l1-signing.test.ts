import { beforeEach, expect, test } from "bun:test";
import { createL1ActionHash, signL1Action } from "@nktkas/hyperliquid/signing";
import { recoverTypedDataAddress, serializeSignature } from "viem";
import { isRejection } from "@/lib/errors";
import { needsChainRestore, restoreChain, signForL1, typedDataSigner, type Provider } from "@/lib/l1-signing";
import { Kind, fakeWallet, owner } from "./fake-wallet";

const action = { type: "reserveRequestWeight", weight: 100, destination: "0xe11a405e62cff89a4148a6d5c345be8646705b8d" };
const nonce = 1798600000000;
const expiresAfter = 1798600120000;
const yes = async () => true;

const sign = (provider: Provider, confirm = yes) =>
  signForL1(provider, confirm, (method) =>
    signL1Action({ wallet: typedDataSigner(provider, owner.address, method) as never, action, nonce, expiresAfter }),
  );

beforeEach(() => localStorage.clear());

// Reference values computed with msgpack + keccak, independent of the SDK.
test("action hash matches the reference", () => {
  expect(createL1ActionHash({ action, nonce })).toBe("0xbac2fe95dbb748cd1718a71fcbe50e04433456f2a7b7cfd3cb59c9551a4441c0");
  expect(createL1ActionHash({ action, nonce, expiresAfter })).toBe("0x7afa2fc670016716c65eace21bb1d307c36c892d1c7f32356f7138499d848c4d");
});

for (const kind of [Kind.MetaMask, Kind.Rabby, Kind.RainbowInApp, Kind.RainbowQr])
  test(`${Kind[kind]} signs as the owner and ends on its original chain`, async () => {
    const wallet = fakeWallet(kind);
    const { r, s, v } = await sign(wallet.provider);
    const signer = await recoverTypedDataAddress({
      domain: {
        name: "Exchange",
        version: "1",
        chainId: 1337,
        verifyingContract: "0x0000000000000000000000000000000000000000",
      },
      types: {
        Agent: [
          { name: "source", type: "string" },
          { name: "connectionId", type: "bytes32" },
        ],
      },
      primaryType: "Agent",
      message: { source: "a", connectionId: createL1ActionHash({ action, nonce, expiresAfter }) },
      signature: serializeSignature({ r, s, v: BigInt(v) }),
    });
    expect(signer).toBe(owner.address);
    expect(wallet.chain()).toBe(8453);
  });

test("Rainbow never sees a network prompt", async () => {
  for (const kind of [Kind.RainbowInApp, Kind.RainbowQr]) {
    const wallet = fakeWallet(kind);
    await sign(wallet.provider);
    expect(wallet.calls.some((c) => c.startsWith("wallet_"))).toBe(false);
  }
});

test("a known network is reused, not added again", async () => {
  const wallet = fakeWallet(Kind.MetaMask, { knows1337: true });
  await sign(wallet.provider);
  expect(wallet.calls).not.toContain("wallet_addEthereumChain");
});

test("declining the setup dialog stops before the wallet prompt", async () => {
  const wallet = fakeWallet(Kind.Rabby);
  await expect(sign(wallet.provider, async () => false)).rejects.toThrow("not added");
  expect(wallet.calls).not.toContain("wallet_addEthereumChain");
  expect(wallet.chain()).toBe(8453);
});

test("rejections stop, are not retried, and restore the chain", async () => {
  for (const reject of ["wallet_addEthereumChain", "wallet_switchEthereumChain"]) {
    const wallet = fakeWallet(Kind.MetaMask, { reject });
    const error = await sign(wallet.provider).catch((e) => e);
    expect(isRejection(error)).toBe(true);
    expect(wallet.chain()).toBe(8453);
  }
  const wallet = fakeWallet(Kind.RainbowQr, { reject: "eth_signTypedData_v4" });
  expect(isRejection(await sign(wallet.provider).catch((e) => e))).toBe(true);
  expect(wallet.calls).toEqual(["eth_signTypedData_v4"]);
});

test("a failed switch back keeps the signature and can be restored later", async () => {
  const options = { failSwitchBack: true };
  const wallet = fakeWallet(Kind.MetaMask, options);
  expect((await sign(wallet.provider)).r).toStartWith("0x");
  expect(await needsChainRestore(wallet.provider)).toBe(true);
  options.failSwitchBack = false;
  await restoreChain(wallet.provider);
  expect(wallet.chain()).toBe(8453);
  expect(await needsChainRestore(wallet.provider)).toBe(false);
});
