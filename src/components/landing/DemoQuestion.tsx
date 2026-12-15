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
    <section aria-labelledby="demo-heading" className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 id="demo-heading" className="text-lg font-semibold">Try a question 🎯</h2>
      <p className="mt-1 text-sm text-slate-500">Question {index + 1} of {DEMOS.length}. No sign-in needed.</p>
      <p className="mt-4"><Maths text={demo.text} /></p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {demo.options.map((option, i) => {
          const isAnswer = i === demo.answer;
          const style = !done
            ? "border-slate-300 hover:border-indigo-400"
            : isAnswer
              ? "border-green-600 bg-green-50"
              : i === picked
                ? "border-red-500 bg-red-50"
                : "border-slate-200 opacity-60";
          return (
            <li key={i}>
              <button type="button" disabled={done} onClick={() => setPicked(i)} className={`w-full rounded-lg border px-3 py-2 text-left ${style}`}>
                <Maths text={option} />
              </button>
            </li>
          );
        })}
      </ul>
      {done && (
        <div role="status" className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-semibold">{picked === demo.answer ? "Correct! ✨" : "Not quite 🙂"}</p>
          <p className="mt-1"><Maths text={demo.solution} /></p>
          <button type="button" onClick={next} className="mt-3 rounded-lg bg-indigo-600 px-3 py-1.5 text-white">Next question</button>
        </div>
      )}
    </section>
  );
};
