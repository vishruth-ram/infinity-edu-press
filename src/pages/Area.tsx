import { useState } from "react";
import { Link, useParams } from "react-router";
import { AREAS } from "../../shared/topics";
import { Path, type NodeState } from "../components/Path";
import { AreaIcon, ErrorText } from "../components/ui";
import { chapterPath, useChapters, type Chapter } from "../lib/curriculum";

const UNITS = [["main", "JEE Main"], ["advanced", "JEE Advanced"], [null, "Other chapters"]] as const;

export const Area = () => {
  const { area: id } = useParams();
  const area = AREAS.find((a) => a.id === id);
  const { chapters, failed } = useChapters();
  const [selected, setSelected] = useState<string | null>(null);

  if (failed) return <ErrorText>Could not load this topic. Refresh to try again.</ErrorText>;
  if (!area) return <p className="card">There is no such topic. <Link to="/" className="font-bold text-accent">Back to all topics</Link></p>;
  if (!chapters) return <p className="text-muted">Loading…</p>;

  const list = chapters.filter((c) => c.area === area.id);
  const finished = (c: Chapter) => c.passed.length === c.levels.length;
  const next = list.find((c) => !finished(c));
  const open = selected ?? next?.id ?? null;

  return (
    <div className="grid items-start gap-8 md:grid-cols-[1fr_1.2fr]">
      <header className="card md:sticky md:top-6">
        <AreaIcon area={area.id} className="size-24" />
        <h1 className="mt-4 text-3xl font-extrabold">{area.title}</h1>
        <p className="mt-2 text-muted">{area.blurb}</p>
        <p className="mt-4 text-sm font-bold">{list.length} chapters, {list.reduce((n, c) => n + c.levels.length, 0)} levels</p>
      </header>

      <div className="space-y-6">
        {list.length === 0 && <p className="card">No chapters here yet.</p>}
        {UNITS.map(([exam, title]) => {
          const unit = list.filter((c) => c.exam === exam);
          if (unit.length === 0) return null;
          const chosen = unit.find((c) => c.id === open);
          return (
            <section key={title} className="space-y-3">
              <h2 className="rounded-2xl border-2 border-brand px-4 py-3 text-center font-extrabold shadow-[0_4px_0_var(--color-brand)]">{title}</h2>
              <Path
                nodes={unit.map((c) => ({ key: c.id, label: c.title, state: (finished(c) ? "done" : c.id === next?.id ? "current" : "open") satisfies NodeState }))}
                selected={open}
                onSelect={setSelected}
              >
                {chosen && (
                  <>
                    <h3 className="text-xl font-extrabold">{chosen.title}</h3>
                    <p className="mt-1 text-sm text-muted">{chosen.guide?.about ?? `${chosen.levels.length} levels of practice.`}</p>
                    <Link to={chapterPath(chosen.id)} className="btn btn-brand mt-4 w-full">Open chapter</Link>
                  </>
                )}
              </Path>
            </section>
          );
        })}
      </div>
    </div>
  );
};
