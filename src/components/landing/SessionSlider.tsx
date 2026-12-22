import { useState } from "react";
import { MAX_QUESTIONS_PER_SESSION } from "../../../worker/lib/entitlements";

const PRESETS = [5, 10, 20, 30];

export const SessionSlider = () => {
  const [count, setCount] = useState(10);
  return (
    <section id="pick" aria-labelledby="count-heading" className="mx-auto w-full max-w-2xl scroll-mt-14 text-center">
      <h2 id="count-heading" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Practise as much as you like</h2>
      <p className="mt-2 text-ink/70">Random questions from the chapter and level you pick. Up to {MAX_QUESTIONS_PER_SESSION} at a time.</p>
      <p key={count} aria-hidden="true" className="pop mt-4 font-display text-8xl font-extrabold tabular-nums">{count}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {PRESETS.map((n) => (
          <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)} className={`rounded-full border-2 border-edge px-4 py-1.5 text-sm font-semibold transition-colors ${count === n ? "bg-ink text-paper" : "bg-surface hover:bg-lime hover:text-night"}`}>{n}</button>
        ))}
      </div>
      <input aria-label="Number of questions" className="mt-5 w-full accent-ink" type="range" min={1} max={MAX_QUESTIONS_PER_SESSION} value={count} onChange={(e) => setCount(Number(e.target.value))} />
      <p className="mt-2 text-sm">{count} questions ≈ <strong>{count * 3} min</strong> if you take 3 min each. Mock tests give 3 min per question too.</p>
    </section>
  );
};
