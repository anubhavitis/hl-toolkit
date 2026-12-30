import { OPTIONS, POST } from "../api/l1-rpc";

// Everything else is served from dist by Workers static assets.
export default {
  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname !== "/api/l1-rpc") return new Response("Not found", { status: 404 });
    if (request.method === "POST") return POST(request);
    if (request.method === "OPTIONS") return OPTIONS();
    return new Response("Method not allowed", { status: 405 });
  },
};
