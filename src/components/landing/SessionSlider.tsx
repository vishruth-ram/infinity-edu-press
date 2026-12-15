import { useState } from "react";
import { MAX_QUESTIONS_PER_SESSION } from "../../../worker/lib/entitlements";

const PRESETS = [5, 10, 20, 30];

export const SessionSlider = () => {
  const [count, setCount] = useState(10);
  return (
    <section aria-labelledby="count-heading" className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 id="count-heading" className="text-lg font-semibold">You choose how much to practise 🎲</h2>
      <p className="mt-1 text-sm text-slate-600">Random questions from the chapter and level you pick. Up to {MAX_QUESTIONS_PER_SESSION} at a time.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.map((n) => (
          <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)} className={`rounded-full px-3 py-1 text-sm ${count === n ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>{n}</button>
        ))}
      </div>
      <input aria-label="Number of questions" className="mt-3 w-full" type="range" min={1} max={MAX_QUESTIONS_PER_SESSION} value={count} onChange={(e) => setCount(Number(e.target.value))} />
      <p className="mt-1 text-sm">{count} questions ≈ <strong>{count * 3} min</strong> if you take 3 min each. Mock tests give 3 min per question too.</p>
    </section>
  );
};
