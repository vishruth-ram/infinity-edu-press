import type { Env } from "../env";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export const googleRedirectUri = (env: Env): string => `${env.APP_URL}/api/auth/google/callback`;

export const googleAuthUrl = (env: Env, state: string): string => {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(env),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return `${AUTH_URL}?${params.toString()}`;
};

// Exchanges the code for an access token, then reads the profile from Google.
export const googleProfile = async (
  env: Env,
  code: string,
  fetcher: typeof fetch = fetch,
): Promise<{ email: string; name: string | null; emailVerified: boolean } | null> => {
  const tokenResponse = await fetcher(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: googleRedirectUri(env),
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return null;
  const { access_token } = (await tokenResponse.json()) as { access_token: string };

  const profileResponse = await fetcher(USERINFO_URL, { headers: { authorization: `Bearer ${access_token}` } });
  if (!profileResponse.ok) return null;
  const profile = (await profileResponse.json()) as { email?: string; name?: string; email_verified?: boolean };
  if (!profile.email) return null;
  return { email: profile.email.toLowerCase(), name: profile.name ?? null, emailVerified: profile.email_verified === true };
};
