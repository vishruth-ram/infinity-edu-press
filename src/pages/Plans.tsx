import { useState } from "react";
import { api, type ApiError } from "../lib/api";
import { LEVELS_PER_CHAPTER } from "../../worker/lib/levels";
import { AI_LIMITS } from "../../worker/lib/entitlements";

export const Plans = ({ plan }: { plan: "free" | "paid" }) => {
  const [error, setError] = useState<string | null>(null);

  const subscribe = async () => {
    setError(null);
    try {
      const data = await api<{ checkoutUrl: string }>("/api/billing/subscribe", { body: {} });
      window.location.href = data.checkoutUrl;
    } catch (e) {
      setError((e as ApiError).error === "payment_unavailable" ? "Payments are not set up yet." : "Could not start checkout.");
    }
  };

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      <div className="card">
        <h2 className="text-2xl font-extrabold">Free</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>20 questions a day</li>
          <li>{AI_LIMITS.free.doubts} AI doubts and {AI_LIMITS.free.analyses} AI analyses a month</li>
          <li>Levels 1–2 per chapter</li>
          <li>1 mock test a month</li>
        </ul>
      </div>
      <div className="card">
        <h2 className="text-2xl font-extrabold">Paid</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>Unlimited questions</li>
          <li>All {LEVELS_PER_CHAPTER} levels per chapter</li>
          <li>Unlimited mock tests</li>
          <li>{AI_LIMITS.paid.doubts} AI doubts and {AI_LIMITS.paid.analyses} AI analyses a month</li>
        </ul>
        {plan === "paid" ? (
          <p className="mt-4 font-semibold text-green-700 dark:text-green-400">You're on the Paid plan.</p>
        ) : (
          <button onClick={subscribe} className="mt-4 btn btn-brand">Subscribe</button>
        )}
        {error && <p className="mt-3 font-semibold text-bad">{error}</p>}
      </div>
    </section>
  );
};
