import { LEVEL_MIN_ANSWERS, LEVEL_PASS_RATIO } from "../../../worker/lib/levels";

const STEPS: [string, string][] = [
  ["Pick a chapter", "Chapters are listed separately for JEE Main and JEE Advanced, so you practise for the exam you are taking."],
  ["Answer questions", "Choose how many you want. After each answer you see whether you were right, with a worked solution."],
  ["Unlock the next level", `Get ${LEVEL_PASS_RATIO * 100}% right over at least ${LEVEL_MIN_ANSWERS} answers and the next level opens.`],
  ["Sit a mock", "When you feel ready, take a timed test and get your score at the end."],
];

export const HowItWorks = () => (
  <section id="how" aria-labelledby="how-heading" className="scroll-mt-14">
    <h2 id="how-heading" className="text-center font-display text-3xl font-extrabold tracking-tight sm:text-4xl">How it works</h2>
    <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map(([title, text], i) => (
        <li key={title} className="rounded-2xl border border-ink/10 p-5">
          <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-lime font-display font-extrabold text-night">{i + 1}</span>
          <h3 className="mt-3 font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-ink/70">{text}</p>
        </li>
      ))}
    </ol>
  </section>
);
