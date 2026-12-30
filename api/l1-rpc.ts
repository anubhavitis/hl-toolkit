// Minimal JSON-RPC endpoint so MetaMask and Rabby can add a network with chain ID 1337.
// Hyperliquid purchases are signed for that chain ID. No transactions are ever sent here.
const RESULTS: Record<string, unknown> = {
  eth_chainId: "0x539",
  net_version: "1337",
  eth_blockNumber: "0x1",
  eth_getBalance: "0x0",
  eth_gasPrice: "0x0",
};

const HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "*",
};

type RpcRequest = { id?: unknown; method?: unknown } | null;

function answer(request: RpcRequest) {
  const id = request?.id ?? null;
  const method = String(request?.method);
  return Object.hasOwn(RESULTS, method)
    ? { jsonrpc: "2.0", id, result: RESULTS[method] }
    : { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not supported" } };
}

export async function POST(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  return Response.json(Array.isArray(body) ? body.map(answer) : answer(body), { headers: HEADERS });
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: HEADERS });
}
