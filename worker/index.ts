import OAuthProvider from "@cloudflare/workers-oauth-provider";
import type { Env } from "./env";
import { handleApi } from "./http/router";
import { handleAuthorize } from "./http/authorize";
import { mcpApiHandler } from "./mcp/handler";
import { MCP_SCOPE } from "./mcp/server";

// The OAuth provider wraps the whole Worker: it answers the OAuth routes and protects /mcp.
// Everything else (the website's /api routes and /authorize) goes to our own handlers.
// The protected-resource address must match the site the client used, so one provider is
// built per origin (localhost, workers.dev, or a custom domain) and reused.
const providers = new Map<string, OAuthProvider<Env>>();

const providerFor = (origin: string): OAuthProvider<Env> => {
  const existing = providers.get(origin);
  if (existing) return existing;
  const provider = new OAuthProvider<Env>({
    apiRoute: "/mcp",
    apiHandler: mcpApiHandler,
    defaultHandler: {
      async fetch(request: Request, env: Env): Promise<Response> {
        if (new URL(request.url).pathname === "/authorize") return handleAuthorize(request, env);
        return handleApi(request, env);
      },
    },
    authorizeEndpoint: "/authorize",
    tokenEndpoint: "/oauth/token",
    clientRegistrationEndpoint: "/oauth/register",
    scopesSupported: [MCP_SCOPE],
    resourceMetadata: { resource: `${origin}/mcp` },
  });
  providers.set(origin, provider);
  return provider;
};

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return providerFor(new URL(request.url).origin).fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
