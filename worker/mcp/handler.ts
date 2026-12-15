import { createMcpHandler } from "agents/mcp/server";
import type { Env } from "../env";
import { serverFor } from "./server";

// The OAuth provider only calls this with a valid access token. ctx.props holds the
// student identity chosen at sign-in (never a password or an upstream token).
export const mcpApiHandler = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const props = ((ctx as ExecutionContext & { props?: Record<string, unknown> }).props ?? {}) as Record<string, unknown>;
    const handler = createMcpHandler(() => serverFor(env, props), { route: "/mcp", authContext: { props } });
    return handler(request, env, ctx);
  },
};
