import { EXAMS } from "../../../worker/lib/exams";

const TYPE_NAMES = { single: "One correct", multiple: "Several correct", numerical: "Type a number", matching: "Matching" };

const ANSWER_STYLES: [string, string][] = [
  ["One correct", "Pick the single right choice out of four."],
  ["Several correct", "Tick every right choice. More than one can be true."],
  ["Type a number", "No choices. Work it out and type your answer."],
  ["Matching", "Match two lists, then pick the choice that pairs them correctly."],
];

// Built from the same numbers the tests use, so this page cannot drift from the app.
export const MockPapers = () => (
  <section id="mocks" aria-labelledby="mocks-heading" className="scroll-mt-14">
    <h2 id="mocks-heading" className="text-center font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Mock tests shaped like the real paper</h2>
    <p className="mx-auto mt-2 max-w-2xl text-center text-ink/70">Maths only, timed, with separate tests for JEE Main and JEE Advanced.</p>
    <div className="mt-6 grid gap-4 lg:grid-cols-3">
      {Object.values(EXAMS).map(({ title, sections, minutes, marking }) => (
        <article key={title} className="rounded-2xl bg-panel p-6 text-white">
          <h3 className="font-display text-xl font-extrabold text-lime">{title}</h3>
          <p className="mt-2 font-semibold">{sections.reduce((total, s) => total + s.count, 0)} questions · {minutes} minutes</p>
          <ul className="mt-3 text-sm">
            {sections.map((s) => (
              <li key={s.type} className="flex justify-between border-b border-white/15 py-1.5">
                <span>{TYPE_NAMES[s.type]}</span>
                <span>{s.count}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-white/80">{marking}</p>
        </article>
      ))}
    </div>
    <p className="mt-3 text-center text-sm text-ink/60">IIT can change the Advanced pattern from year to year.</p>

    <h3 className="mt-10 text-center font-display text-2xl font-extrabold tracking-tight">Four ways to answer</h3>
    <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {ANSWER_STYLES.map(([name, text]) => (
        <div key={name} className="rounded-2xl border border-ink/10 p-5">
          <dt className="font-semibold">{name}</dt>
          <dd className="mt-1 text-sm text-ink/70">{text}</dd>
        </div>
      ))}
    </dl>
  </section>
);
