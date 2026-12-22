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
    <section id="levels" aria-labelledby="levels-heading" className="scroll-mt-14 rounded-3xl bg-panel p-6 text-white sm:p-10">
      <h2 id="levels-heading" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Climb one level at a time</h2>
      <p className="mt-2 max-w-xl text-white/75">
        Every chapter has {LEVELS_PER_CHAPTER} levels. Score {LEVEL_PASS_RATIO * 100}% or more on at least {LEVEL_MIN_ANSWERS} answers to open the next one. Move the sliders to try it.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">Answered: <strong>{answered}</strong>
          <input className="mt-2 w-full accent-lime" type="range" min={0} max={30} value={answered} onChange={(e) => setAnswered(Number(e.target.value))} />
        </label>
        <label className="text-sm">Correct: <strong>{safeCorrect}</strong>
          <input className="mt-2 w-full accent-lime" type="range" min={0} max={30} value={safeCorrect} onChange={(e) => setCorrect(Number(e.target.value))} />
        </label>
      </div>
      <ol className="mt-8 flex h-44 items-end gap-2 sm:gap-3" aria-label="Levels in a chapter">
        {Array.from({ length: LEVELS_PER_CHAPTER }, (_, i) => {
          const open = i + 1 <= unlocked;
          return (
            <li key={`${i}-${open}`} style={{ height: `${40 + i * 15}%` }} className={`flex flex-1 items-start justify-center rounded-t-xl pt-3 text-sm font-bold transition-colors ${open ? "pop bg-lime text-night" : "bg-white/12 text-white/60"}`}>
              {open ? `L${i + 1}` : `🔒 L${i + 1}`}
            </li>
          );
        })}
      </ol>
      <p role="status" className="mt-4 font-semibold">
        {passed ? "Level 2 unlocked! 🎉" : answered < LEVEL_MIN_ANSWERS ? `Answer at least ${LEVEL_MIN_ANSWERS} questions first.` : "Level 2 is still locked. A little more practice 💪"}
      </p>
    </section>
  );
};
