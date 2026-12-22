import { useState } from "react";
import { api, type ApiError } from "../lib/api";
import { LEVELS_PER_CHAPTER } from "../../worker/lib/levels";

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
      <div className="rounded-lg bg-surface p-4 shadow-sm">
        <h2 className="text-xl font-semibold">Free</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>20 questions a day</li>
          <li>Levels 1–2 per chapter</li>
          <li>1 mock test a month</li>
        </ul>
      </div>
      <div className="rounded-lg bg-surface p-4 shadow-sm">
        <h2 className="text-xl font-semibold">Paid</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>Unlimited questions</li>
          <li>All {LEVELS_PER_CHAPTER} levels per chapter</li>
          <li>Unlimited mock tests</li>
          <li>AI helper (coming soon)</li>
        </ul>
        {plan === "paid" ? (
          <p className="mt-4 font-semibold text-green-700 dark:text-green-400">You're on the Paid plan.</p>
        ) : (
          <button onClick={subscribe} className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white">Subscribe</button>
        )}
        {error && <p className="mt-3 text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </section>
  );
};
