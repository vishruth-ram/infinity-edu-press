import { useState } from "react";
import { Link, useParams } from "react-router";
import { AREAS } from "../../shared/topics";
import { LevelCard } from "../components/LevelCard";
import { Rungs } from "../components/Rungs";
import { AreaIcon, ErrorText } from "../components/ui";
import { chapterPath, levelState, useChapters } from "../lib/curriculum";
import type { Me } from "../App";

const UNITS = [["main", "JEE Main"], ["advanced", "JEE Advanced"], [null, "Other chapters"]] as const;

// A topic opens as a tree: the topic is the root, and each chapter is a branch with its own ladder.
export const Area = ({ me }: { me: Me }) => {
  const { area: id } = useParams();
  const area = AREAS.find((a) => a.id === id);
  const { chapters, failed } = useChapters();
  const [selected, setSelected] = useState<{ chapter: string; level: number } | null>(null);

  if (failed) return <ErrorText>Could not load this topic. Refresh to try again.</ErrorText>;
  if (!area) return <p className="card">There is no such topic. <Link to="/" className="font-bold text-accent">Back to all topics</Link></p>;
  if (!chapters) return <p className="text-muted">Loading…</p>;

  const list = chapters.filter((c) => c.area === area.id);

  return (
    <div className="space-y-10">
      <header className="flex items-center gap-4">
        <AreaIcon area={area.id} className="size-20" />
        <div>
          <h1 className="text-3xl font-extrabold">{area.title}</h1>
          <p className="text-muted">{area.blurb} Climb each chapter from the bottom.</p>
        </div>
      </header>

      {list.length === 0 && <p className="card">No chapters here yet.</p>}
      {UNITS.map(([exam, title]) => {
        const unit = list.filter((c) => c.exam === exam);
        if (unit.length === 0) return null;
        const chosen = unit.find((c) => c.id === selected?.chapter);
        return (
          <section key={title} className="space-y-4">
            <h2 className="rounded-2xl border-2 border-brand px-4 py-3 text-center font-extrabold shadow-[0_4px_0_var(--color-brand)]">{title}</h2>
            {/* Wide trees scroll sideways inside this box, so the page itself never does. */}
            <div className="overflow-x-auto pt-4 pb-2">
              <ul className="mx-auto flex w-max items-end">
                {unit.map((chapter, i) => (
                  <li key={chapter.id} className="flex w-36 flex-col items-center">
                    <Rungs
                      name={chapter.title}
                      rungs={chapter.levels.map((level) => ({ level, state: levelState(chapter, me.plan, level) }))}
                      selected={selected?.chapter === chapter.id ? selected.level : null}
                      onSelect={(level) => setSelected({ chapter: chapter.id, level })}
                    />
                    <span aria-hidden="true" className="h-4 w-1.5 bg-brand" />
                    <Link to={chapterPath(chapter.id)} className="flex h-16 w-32 items-center justify-center rounded-2xl border-2 border-line bg-surface px-2 text-center text-sm leading-tight font-extrabold hover:border-brand">
                      {chapter.title}
                    </Link>
                    {/* The branch: half a line toward each neighbour, then down to the trunk. */}
                    <span aria-hidden="true" className="h-4 w-1.5 bg-brand" />
                    <span aria-hidden="true" className="flex w-full">
                      <span className={`h-1.5 flex-1 ${i > 0 ? "bg-brand" : ""}`} />
                      <span className={`h-1.5 flex-1 ${i < unit.length - 1 ? "bg-brand" : ""}`} />
                    </span>
                  </li>
                ))}
              </ul>
              <div aria-hidden="true" className="mx-auto h-6 w-1.5 bg-brand" />
              <div className="mx-auto w-max rounded-full bg-brand px-5 py-2 font-extrabold text-white">{area.title}</div>
            </div>
            {chosen && selected ? (
              <div className="space-y-2 text-center">
                <p className="font-extrabold">{chosen.title}</p>
                <LevelCard chapter={chosen} plan={me.plan} level={selected.level} />
              </div>
            ) : (
              <p className="text-center text-sm text-muted">Pick a level to start, or a chapter name to read the idea first.</p>
            )}
          </section>
        );
      })}
    </div>
  );
};
