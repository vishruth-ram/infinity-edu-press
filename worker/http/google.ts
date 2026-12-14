const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

type GoogleConfig = { clientId: string; clientSecret: string };

// The redirect must match one registered in Google Cloud, so it is built from the
// address the request came in on (the live site or localhost).
export const googleRedirectUri = (origin: string): string => `${origin}/api/auth/google/callback`;

export const googleAuthUrl = (config: GoogleConfig, origin: string, state: string): string => {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: googleRedirectUri(origin),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return `${AUTH_URL}?${params.toString()}`;
};

// Exchanges the code for an access token, then reads the profile from Google.
export const googleProfile = async (
  config: GoogleConfig,
  origin: string,
  code: string,
  fetcher: typeof fetch = fetch,
): Promise<{ email: string; name: string | null; emailVerified: boolean } | null> => {
  const tokenResponse = await fetcher(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: googleRedirectUri(origin),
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
