import type { Env } from "../env";
import { d1Db } from "../db-d1";
import { currentUser } from "./session";
import { MCP_SCOPE } from "../mcp/server";

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

const page = (body: string): string => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect to Infinity Edupress</title>
<style>body{font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;margin:0;display:grid;min-height:100vh;place-items:center;padding:16px}main{background:#fff;max-width:420px;border-radius:16px;padding:24px;box-shadow:0 1px 3px #0002}button{font:inherit;padding:10px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;cursor:pointer}button.go{background:#4f46e5;color:#fff;border-color:#4f46e5}li{margin:4px 0}</style></head><body><main>${body}</main></body></html>`;

const htmlResponse = (body: string, headers: Headers, status = 200): Response => {
  headers.set("content-type", "text/html; charset=utf-8");
  return new Response(page(body), { status, headers });
};

// /authorize: sign the student in with the existing Google session, ask for consent, then hand
// the connected app a token. The grant is read-only (tests:read).
export const handleAuthorize = async (request: Request, env: Env): Promise<Response> => {
  const url = new URL(request.url);
  const now = new Date();
  const user = await currentUser(d1Db(env.DB), request, now);

  if (!user) {
    const next = encodeURIComponent(`${url.pathname}${url.search}`);
    return new Response(null, { status: 302, headers: { location: `/api/auth/google?next=${next}` } });
  }

  if (request.method === "POST") {
    const form = await request.formData();
    const handle = String(form.get("handle") ?? "");
    try {
      if (form.get("decision") !== "approve") {
        const denied = await env.OAUTH_PROVIDER.denyConsent(request, handle);
        denied.headers.set("location", denied.redirectTo);
        return new Response(null, { status: 302, headers: denied.headers });
      }
      const approved = await env.OAUTH_PROVIDER.approveConsent(request, handle, { scope: [MCP_SCOPE] });
      const { redirectTo } = await env.OAUTH_PROVIDER.completeAuthorization({
        request: approved.request,
        userId: user.id,
        metadata: { label: "AI assistant connection" },
        scope: [MCP_SCOPE],
        props: { userId: user.id, name: user.name },
      });
      approved.headers.set("location", redirectTo);
      return new Response(null, { status: 302, headers: approved.headers });
    } catch {
      return htmlResponse("<h1>This request expired</h1><p>Please go back to the app and connect again.</p>", new Headers(), 400);
    }
  }

  try {
    const authRequest = await env.OAUTH_PROVIDER.parseAuthRequest(request);
    const details = await env.OAUTH_PROVIDER.describeConsent(authRequest);
    const consent = await env.OAUTH_PROVIDER.beginConsent(authRequest);
    const body = `<h1>Connect ${escapeHtml(details.clientName)}?</h1>
<p><strong>${escapeHtml(details.clientName)}</strong> (${escapeHtml(details.redirectHost)}) wants to read your Infinity Edupress results.</p>
<p>It will be able to:</p>
<ul><li>see your plan and questions left today</li><li>see your practice and mock test history</li><li>see which chapters and levels you have unlocked</li></ul>
<p>It <strong>cannot</strong> change anything, answer questions, or see answers to a mock test that is still running. You can disconnect it any time.</p>
<form method="post" action="/authorize">
<input type="hidden" name="handle" value="${escapeHtml(consent.handle)}">
<button class="go" name="decision" value="approve">Allow</button> <button name="decision" value="deny">Cancel</button>
</form>`;
    return htmlResponse(body, consent.headers);
  } catch {
    return htmlResponse("<h1>Cannot connect</h1><p>This connection request is not valid.</p>", new Headers(), 400);
  }
};
