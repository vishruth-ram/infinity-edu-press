// Razorpay signs webhook bodies with HMAC-SHA256 (hex) using the webhook secret.
const toHex = (bytes: ArrayBuffer): string =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

const constantTimeEquals = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const signWebhookBody = async (rawBody: string, secret: string): Promise<string> => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
};

export const isValidWebhookSignature = async (
  rawBody: string,
  signature: string | null,
  secret: string,
): Promise<boolean> => {
  if (!signature) return false;
  const expected = await signWebhookBody(rawBody, secret);
  return constantTimeEquals(expected, signature);
};
