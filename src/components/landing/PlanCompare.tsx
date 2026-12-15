import { FREE_DAILY_QUESTION_LIMIT, FREE_MAX_LEVEL, FREE_MOCKS_PER_MONTH } from "../../../worker/lib/entitlements";
import { LEVELS_PER_CHAPTER } from "../../../worker/lib/levels";

const ROWS: [string, string, string][] = [
  ["Questions per day", `${FREE_DAILY_QUESTION_LIMIT}`, "Unlimited"],
  ["Levels per chapter", `1–${FREE_MAX_LEVEL}`, `1–${LEVELS_PER_CHAPTER}`],
  ["Mock tests", `${FREE_MOCKS_PER_MONTH} per month`, "Unlimited"],
  ["AI assistant", "—", "Coming soon"],
  ["Connect to ChatGPT / Claude (read-only)", "Included", "Included"],
];

export const PlanCompare = () => (
  <section aria-labelledby="plans-heading" className="rounded-2xl bg-white p-5 shadow-sm">
    <h2 id="plans-heading" className="text-lg font-semibold">Free or paid 💸</h2>
    <p className="mt-1 text-sm text-slate-500">Pricing coming soon. Start free today.</p>
    <table className="mt-3 w-full text-left text-sm">
      <thead>
        <tr className="border-b border-slate-200"><th className="py-2 font-medium">Feature</th><th className="py-2 font-medium">Free</th><th className="py-2 font-medium">Paid</th></tr>
      </thead>
      <tbody>
        {ROWS.map(([feature, free, paid]) => (
          <tr key={feature} className="border-b border-slate-100"><th scope="row" className="py-2 font-normal">{feature}</th><td className="py-2">{free}</td><td className="py-2">{paid}</td></tr>
        ))}
      </tbody>
    </table>
  </section>
);
