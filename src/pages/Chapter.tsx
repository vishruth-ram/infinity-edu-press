import { useState } from "react";
import { Link, useParams } from "react-router";
import { AREAS } from "../../shared/topics";
import { FREE_MAX_LEVEL } from "../../worker/lib/entitlements";
import { LEVEL_MIN_ANSWERS, LEVEL_PASS_RATIO } from "../../worker/lib/levels";
import { Path, type NodeState } from "../components/Path";
import { AreaIcon, ErrorText } from "../components/ui";
import { practicePath, useChapters } from "../lib/curriculum";
import { Maths } from "../lib/maths";
import type { Me } from "../App";

export const Chapter = ({ me }: { me: Me }) => {
  const { chapter: id } = useParams();
  const { chapters, failed } = useChapters();
  const [selected, setSelected] = useState<number | null>(null);

  if (failed) return <ErrorText>Could not load this chapter. Refresh to try again.</ErrorText>;
  if (!chapters) return <p className="text-muted">Loading…</p>;
  const chapter = chapters.find((c) => c.id === id);
  if (!chapter) return <p className="card">There is no such chapter. <Link to="/" className="font-bold text-accent">Back to all topics</Link></p>;

  const { guide, levels, passed, unlocked } = chapter;
  const level = selected ?? unlocked;
  const needsPaid = (n: number) => me.plan === "free" && n > FREE_MAX_LEVEL;
  const stateOf = (n: number): NodeState => (passed.includes(n) ? "done" : n > unlocked || needsPaid(n) ? "locked" : n === unlocked ? "current" : "open");
  const area = AREAS.find((a) => a.id === chapter.area)!;

  return (
    <div className="grid items-start gap-8 md:grid-cols-[1.2fr_1fr]">
      <div className="space-y-6">
        <header className="flex items-center gap-4">
          <AreaIcon area={chapter.area} className="size-20" />
          <div>
            <Link to={`/area/${area.id}`} className="text-sm font-bold text-accent">{area.title}</Link>
            <h1 className="text-3xl font-extrabold text-balance">{chapter.title}</h1>
          </div>
        </header>

        {guide ? (
          <>
            <section className="card space-y-3">
              <h2 className="text-xl font-extrabold">What it is</h2>
              <p>{guide.about}</p>
              <h2 className="text-xl font-extrabold">Why it works</h2>
              <p>{guide.why}</p>
            </section>
            <section aria-labelledby="subtopics">
              <h2 id="subtopics" className="mb-3 text-xl font-extrabold">Inside this chapter</h2>
              {/* A small tree: one trunk, a branch to each subtopic. */}
              <ul className="ml-3 border-l-2 border-line">
                {guide.subtopics.map((s) => (
                  <li key={s.name} className="relative pb-3 pl-7 before:absolute before:top-6 before:left-0 before:w-6 before:border-t-2 before:border-line">
                    <div className="rounded-2xl bg-soft px-4 py-3">
                      <h3 className="font-extrabold">{s.name}</h3>
                      <p className="text-sm text-muted">{s.idea}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
            <section className="card">
              <h2 className="mb-2 text-xl font-extrabold">Formulas to remember</h2>
              <ul className="space-y-3">
                {guide.formulas.map((f) => (
                  <li key={f} className="overflow-x-auto rounded-2xl bg-accent-soft px-4 py-3 text-lg"><Maths text={f} /></li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <p className="card text-muted">No explanation for this chapter yet. Each question still shows its solution after you answer.</p>
        )}
      </div>

      <section aria-labelledby="levels" className="order-first md:order-none">
        <h2 id="levels" className="text-center text-xl font-extrabold">Levels</h2>
        <p className="text-center text-sm text-muted">
          Get {LEVEL_PASS_RATIO * 100}% of at least {LEVEL_MIN_ANSWERS} questions right to open the next one.
        </p>
        <Path nodes={levels.map((n) => ({ key: String(n), label: `Level ${n}`, state: stateOf(n) }))} selected={String(level)} onSelect={(key) => setSelected(Number(key))}>
          {needsPaid(level) ? (
            <>
              <p className="font-bold">Level {level} is part of the Paid plan.</p>
              <Link to="/plans" className="btn btn-quiet mt-4 w-full">See plans</Link>
            </>
          ) : level > unlocked ? (
            <p className="font-bold">Pass the level before this one to open it.</p>
          ) : (
            <Link to={practicePath(chapter.id, level)} className="btn btn-brand w-full">Start level {level}</Link>
          )}
        </Path>
      </section>
    </div>
  );
};
