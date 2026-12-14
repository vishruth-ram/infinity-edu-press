import type { Env } from "../env";

const API = "https://api.razorpay.com/v1";
export const SUBSCRIPTION_CYCLES = 120; // monthly cycles to request up front

// Creates a Razorpay subscription and returns the checkout link the student opens.
export const createRazorpaySubscription = async (
  env: Env,
  userId: string,
  fetcher: typeof fetch = fetch,
): Promise<{ id: string; shortUrl: string } | null> => {
  const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  const response = await fetcher(`${API}/subscriptions`, {
    method: "POST",
    headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
    body: JSON.stringify({
      plan_id: env.RAZORPAY_PLAN_ID,
      total_count: SUBSCRIPTION_CYCLES,
      customer_notify: 1,
      notes: { user_id: userId },
    }),
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { id: string; short_url: string };
  return { id: body.id, shortUrl: body.short_url };
};
