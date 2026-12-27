import { AI_LIMITS, FREE_DAILY_QUESTION_LIMIT, FREE_MAX_LEVEL, FREE_MOCKS_PER_MONTH } from "../../../worker/lib/entitlements";
import { LEVELS_PER_CHAPTER } from "../../../worker/lib/levels";

const ROWS: [string, string, string][] = [
  ["Questions per day", `${FREE_DAILY_QUESTION_LIMIT}`, "Unlimited"],
  ["Levels per chapter", `1–${FREE_MAX_LEVEL}`, `1–${LEVELS_PER_CHAPTER}`],
  ["Mock tests", `${FREE_MOCKS_PER_MONTH} per month`, "Unlimited"],
  ["AI doubts per month", `${AI_LIMITS.free.doubts}`, `${AI_LIMITS.paid.doubts}`],
  ["AI test analyses per month", `${AI_LIMITS.free.analyses}`, `${AI_LIMITS.paid.analyses}`],
  ["Connect to ChatGPT / Claude (read-only)", "Included", "Included"],
];

export const PlanCompare = () => (
  <section id="plans" aria-labelledby="plans-heading" className="scroll-mt-14">
    <h2 id="plans-heading" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl text-center">Start free</h2>
    <p className="mt-2 text-center text-ink/70">Paid pricing is coming soon.</p>
    <table className="mx-auto mt-6 w-full max-w-3xl border-separate border-spacing-0 text-left text-sm sm:text-base">
      <thead>
        <tr><th className="border-b-2 border-ink py-3 pr-2 font-semibold">Feature</th><th className="border-b-2 border-ink p-3 font-semibold">Free</th><th className="rounded-t-2xl bg-panel p-3 font-semibold text-lime">Paid</th></tr>
      </thead>
      <tbody>
        {ROWS.map(([feature, free, paid]) => (
          <tr key={feature}><th scope="row" className="border-b border-ink/10 py-3 pr-2 font-normal">{feature}</th><td className="border-b border-ink/10 p-3">{free}</td><td className="border-b border-white/15 bg-panel p-3 text-white">{paid}</td></tr>
        ))}
      </tbody>
    </table>
  </section>
);
