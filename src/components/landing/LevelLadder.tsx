import { useState } from "react";
import { isLevelPassed, LEVEL_MIN_ANSWERS, LEVEL_PASS_RATIO, LEVELS_PER_CHAPTER } from "../../../worker/lib/levels";

// Drag the score to see how levels unlock. Uses the same rule as the real app.
export const LevelLadder = () => {
  const [answered, setAnswered] = useState(10);
  const [correct, setCorrect] = useState(7);
  const safeCorrect = Math.min(correct, answered);
  const passed = isLevelPassed({ correct: safeCorrect, total: answered });
  const unlocked = passed ? 2 : 1;

  return (
    <section aria-labelledby="levels-heading" className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 id="levels-heading" className="text-lg font-semibold">Level up, one step at a time 🪜</h2>
      <p className="mt-1 text-sm text-slate-600">
        Every chapter has {LEVELS_PER_CHAPTER} levels. Score {LEVEL_PASS_RATIO * 100}% or more on at least {LEVEL_MIN_ANSWERS} answers to open the next one. Play with the sliders:
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Answered: <strong>{answered}</strong>
          <input className="mt-1 w-full" type="range" min={0} max={30} value={answered} onChange={(e) => setAnswered(Number(e.target.value))} />
        </label>
        <label className="text-sm">Correct: <strong>{safeCorrect}</strong>
          <input className="mt-1 w-full" type="range" min={0} max={30} value={safeCorrect} onChange={(e) => setCorrect(Number(e.target.value))} />
        </label>
      </div>
      <ol className="mt-4 flex gap-2" aria-label="Levels in a chapter">
        {Array.from({ length: LEVELS_PER_CHAPTER }, (_, i) => {
          const open = i + 1 <= unlocked;
          return (
            <li key={i} className={`flex h-12 flex-1 items-center justify-center rounded-lg text-sm font-semibold ${open ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-500"}`}>
              {open ? `L${i + 1}` : `🔒 L${i + 1}`}
            </li>
          );
        })}
      </ol>
      <p role="status" className="mt-3 text-sm">
        {passed ? "Level 2 unlocked! 🎉" : answered < LEVEL_MIN_ANSWERS ? `Answer at least ${LEVEL_MIN_ANSWERS} questions first.` : "Level 2 is still locked. A little more practice 💪"}
      </p>
    </section>
  );
};
