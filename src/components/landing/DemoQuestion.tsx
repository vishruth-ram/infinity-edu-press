import { useState } from "react";
import { Maths } from "../../lib/maths";

type Demo = { text: string; options: string[]; answer: number; solution: string };

const DEMOS: Demo[] = [
  {
    text: "If $f(x) = x^3 - 3x$, how many real values of $x$ satisfy $f'(x) = 0$?",
    options: ["0", "1", "2", "3"],
    answer: 2,
    solution: "$f'(x) = 3x^2 - 3 = 0$ gives $x = 1$ or $x = -1$. So there are 2 values.",
  },
  {
    text: "The sum of the roots of $x^2 - 7x + 12 = 0$ is:",
    options: ["$-7$", "$7$", "$12$", "$-12$"],
    answer: 1,
    solution: "For $ax^2 + bx + c = 0$ the sum of roots is $-b/a = 7$.",
  },
  {
    text: "$\\displaystyle \\lim_{x \\to 0} \\frac{\\sin 3x}{x} =$",
    options: ["$0$", "$1$", "$3$", "$\\tfrac{1}{3}$"],
    answer: 2,
    solution: "Write it as $3 \\cdot \\frac{\\sin 3x}{3x}$. The fraction tends to 1, so the limit is $3$.",
  },
];

// A tiny try-it-now question that runs fully in the browser. No sign-in, nothing is saved.
export const DemoQuestion = () => {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const demo = DEMOS[index];
  const done = picked !== null;

  const next = () => {
    setIndex((index + 1) % DEMOS.length);
    setPicked(null);
  };

  return (
    <section id="try" aria-labelledby="demo-heading" className="mx-auto max-w-2xl scroll-mt-14 rounded-3xl border-2 border-edge bg-surface p-6 shadow-[8px_8px_0_var(--color-lilac)] sm:p-8">
      <h2 id="demo-heading" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Try a question</h2>
      <p className="mt-1 text-sm text-muted">Question {index + 1} of {DEMOS.length}. No sign-in needed.</p>
      <p key={index} className="rise mt-6 text-lg"><Maths text={demo.text} /></p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {demo.options.map((option, i) => {
          const isAnswer = i === demo.answer;
          const style = !done
            ? "border-ink/20 hover:-translate-y-0.5 hover:border-ink hover:bg-paper"
            : isAnswer
              ? "pop border-green-700 bg-mint/50 dark:bg-mint/20"
              : i === picked
                ? "shake border-red-600 bg-coral/40 dark:bg-coral/20"
                : "border-ink/10 opacity-50";
          return (
            <li key={i}>
              <button type="button" disabled={done} onClick={() => setPicked(i)} className={`w-full rounded-xl border-2 px-4 py-3 text-left transition ${style}`}>
                <Maths text={option} />
              </button>
            </li>
          );
        })}
      </ul>
      {done && (
        <div role="status" className="rise mt-5 rounded-xl bg-paper p-4 text-sm">
          <p className="font-semibold">{picked === demo.answer ? "Correct! ✨" : "Not quite. Here is how to do it."}</p>
          <p className="mt-1"><Maths text={demo.solution} /></p>
          <button type="button" onClick={next} className="mt-3 rounded-full bg-ink px-4 py-2 font-semibold text-paper">Next question</button>
        </div>
      )}
    </section>
  );
};
