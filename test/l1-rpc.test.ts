import { expect, test } from "bun:test";
import { POST } from "../api/l1-rpc";

const call = async (body: string) => (await POST(new Request("https://x/api/l1-rpc", { method: "POST", body }))).json();

test("answers the chain ID wallets check, echoing the id", async () => {
  expect(await call('{"jsonrpc":"2.0","id":7,"method":"eth_chainId"}')).toEqual({ jsonrpc: "2.0", id: 7, result: "0x539" });
  expect(await call('[{"id":"a","method":"eth_chainId"}]')).toEqual([{ jsonrpc: "2.0", id: "a", result: "0x539" }]);
});

test("refuses everything else, including bad input", async () => {
  for (const body of ['{"id":1,"method":"eth_sendRawTransaction"}', '{"id":1,"method":"toString"}', "not json"])
    expect((await call(body)).error.code).toBe(-32601);
});
