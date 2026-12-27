import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { AREAS, describeChapter, type AreaId } from "../../shared/topics";
import type { ChapterNode, TopicPick } from "../../worker/services/custom";
import { chapterPath } from "../lib/curriculum";

// The course planner: Mathematics → topic → chapter → sub-topic. Each row hangs from the
// node opened above it. All columns are the same width, so the branches line up.
// On a phone the rows stack downwards instead, so nothing scrolls sideways.

const BLUE = "#4f6bed";
const ORANGE = "#f59e42";
const RED = "#f05252";
const DARK = "var(--color-ink)";

const key = (chapter: string, topic: string | null) => `${chapter}\u001f${topic ?? ""}`;
const keysOf = (c: ChapterNode) => (c.topics.length ? c.topics.map((t) => key(c.chapter, t.topic)) : [key(c.chapter, null)]);

// What to ask the server for: a chapter ticked in full is sent as one pick.
export const picksFrom = (chapters: ChapterNode[], ticked: ReadonlySet<string>): TopicPick[] =>
  chapters.flatMap((c): TopicPick[] => {
    if (keysOf(c).every((k) => ticked.has(k))) return [{ chapter: c.chapter, topic: null }];
    return c.topics.filter((t) => ticked.has(key(c.chapter, t.topic))).map((t) => ({ chapter: c.chapter, topic: t.topic }));
  });

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
export const questionsIn = (levels: Record<number, number>, allowed: (level: number) => boolean) =>
  sum(Object.entries(levels).filter(([level]) => allowed(Number(level))).map(([, n]) => n));

type Stats = { questions: number; answered: number; correct: number };
const statsOf = (chapters: ChapterNode[]): Stats => {
  const topics = chapters.flatMap((c) => c.topics);
  return {
    questions: sum(topics.map((t) => sum(Object.values(t.levels)))),
    answered: sum(topics.map((t) => t.answered)),
    correct: sum(topics.map((t) => t.correct)),
  };
};
const accuracy = ({ answered, correct }: { answered: number; correct: number }) => (answered ? `${Math.round((100 * correct) / answered)}%` : "—");

const at = (column: number) => `calc(var(--col) * ${column} + var(--col) / 2 - var(--gap) / 2)`;

// Lines from the parent's column down to every child.
const Branch = ({ from, count, color }: { from: number; count: number; color: string }) => {
  const right = Math.max(from, count - 1);
  return (
    <div aria-hidden="true" className="relative hidden h-12 sm:block">
      <span className="absolute top-0 h-6 w-0.5" style={{ left: at(from), background: color }} />
      <span className="absolute top-6 h-0.5" style={{ left: at(0), width: `calc(var(--col) * ${right})`, background: color }} />
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="absolute top-6 h-6 w-0.5" style={{ left: at(i), background: color }} />
      ))}
      <span className="absolute top-2 grid size-7 -translate-x-1/2 place-items-center rounded-full border-2 border-line bg-surface text-lg leading-none font-bold" style={{ left: at(from), color }}>+</span>
    </div>
  );
};

type NodeProps = {
  color: string;
  title: string;
  subtitle: string;
  open?: boolean;
  onOpen?: () => void;
  stats?: [string, string | number][];
  tick?: { state: "none" | "some" | "all"; onChange: () => void };
  link?: ReactNode;
};

const Node = ({ color, title, subtitle, open = false, onOpen, stats, tick, link }: NodeProps) => (
  <div
    className={`w-full shrink-0 overflow-hidden rounded-2xl border-2 sm:w-[calc(var(--col)-var(--gap))] ${open ? "text-white" : "bg-surface"}`}
    style={{
      borderColor: open ? "transparent" : "var(--color-line)",
      background: open ? `linear-gradient(110deg, ${color}, color-mix(in srgb, ${color} 65%, white))` : undefined,
    }}
  >
    <div className="flex items-stretch gap-2 p-2">
      {!open && <span aria-hidden="true" className="w-1 shrink-0 rounded-full" style={{ background: color }} />}
      {tick && (
        <input
          type="checkbox"
          aria-label={`Pick ${title}`}
          className="size-5 shrink-0 self-center"
          checked={tick.state === "all"}
          ref={(el) => {
            if (el) el.indeterminate = tick.state === "some";
          }}
          onChange={tick.onChange}
        />
      )}
      <button type="button" disabled={!onOpen && !tick} aria-expanded={onOpen ? open : undefined} onClick={onOpen ?? tick?.onChange} className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-default">
        <span className="block text-sm leading-tight font-extrabold">{title}</span>
        <span className={`block text-xs ${open ? "text-white/90" : "text-muted"}`}>{subtitle}</span>
      </button>
    </div>
    {stats && (
      <dl className="grid grid-cols-3 divide-x divide-white/40 border-t border-white/40 text-center">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse px-1 py-1.5">
            <dt className="text-[0.65rem]">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    )}
    {link && <div className="border-t border-white/40 px-3 py-1 text-right text-xs font-bold underline">{link}</div>}
  </div>
);

// What a row holds, said in words where there are no branch lines to show it.
const RowName = ({ color, children }: { color: string; children: ReactNode }) => (
  <p className="mt-4 mb-2 flex items-center gap-2 text-sm font-extrabold sm:hidden">
    <span aria-hidden="true" className="size-3 rounded-full" style={{ background: color }} />
    {children}
  </p>
);

const many = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const TopicTree = ({ chapters, ticked, onTicked }: { chapters: ChapterNode[]; ticked: ReadonlySet<string>; onTicked: (next: Set<string>) => void }) => {
  const [areaId, setAreaId] = useState<AreaId | null>(null);
  const [chapterId, setChapterId] = useState<string | null>(null);

  const areas = AREAS.map((area) => ({ ...area, chapters: chapters.filter((c) => describeChapter(c.chapter).area === area.id) })).filter((a) => a.chapters.length);
  const areaAt = areas.findIndex((a) => a.id === areaId);
  const area = areas[areaAt];
  const chapterAt = area?.chapters.findIndex((c) => c.chapter === chapterId) ?? -1;
  const chapter = area?.chapters[chapterAt];

  const pickedIn = (list: ChapterNode[]) => list.flatMap(keysOf).filter((k) => ticked.has(k)).length;
  const toggle = (keys: string[]) => {
    const next = new Set(ticked);
    const all = keys.every((k) => next.has(k));
    for (const k of keys) {
      if (all) next.delete(k);
      else next.add(k);
    }
    onTicked(next);
  };
  const stateOf = (keys: string[]) => {
    const n = keys.filter((k) => ticked.has(k)).length;
    return n === 0 ? "none" : n === keys.length ? "all" : "some";
  };
  const statsRow = (list: ChapterNode[]): [string, string | number][] => {
    const stats = statsOf(list);
    return [["Questions", stats.questions], ["Accuracy", accuracy(stats)], ["Picked", pickedIn(list)]];
  };
  const row = "flex flex-col gap-[var(--gap)] sm:flex-row sm:items-start";

  return (
    <div className="overflow-x-auto pb-3 [--col:14rem] [--gap:0.75rem]">
      {/* One scrolling box holds every row, so branches stay under their parents. */}
      <div className="sm:w-max sm:min-w-full">
        <div className={row}>
          <Node color={BLUE} title="Mathematics" subtitle={`Contains ${many(areas.length, "topic")}`} open stats={statsRow(chapters)} />
        </div>
        <Branch from={0} count={areas.length} color={BLUE} />
        <RowName color={BLUE}>Topics</RowName>
        <div className={row}>
          {areas.map((a) => (
            <Node
              key={a.id}
              color={BLUE}
              title={a.title}
              subtitle={`Contains ${many(a.chapters.length, "chapter")}${pickedIn(a.chapters) ? ` · ${pickedIn(a.chapters)} picked` : ""}`}
              open={a.id === areaId}
              onOpen={() => {
                setAreaId(a.id === areaId ? null : a.id);
                setChapterId(null);
              }}
              stats={a.id === areaId ? statsRow(a.chapters) : undefined}
              link={a.id === areaId ? <Link to={`/area/${a.id}`}>Level ladders</Link> : undefined}
            />
          ))}
        </div>
        {area && (
          <>
            <Branch from={areaAt} count={area.chapters.length} color={ORANGE} />
            <RowName color={ORANGE}>{area.title}: chapters</RowName>
            <div className={row}>
              {area.chapters.map((c) => {
                const { title, exam } = describeChapter(c.chapter);
                const open = c.chapter === chapterId;
                return (
                  <Node
                    key={c.chapter}
                    color={ORANGE}
                    title={title}
                    subtitle={[exam && (exam === "main" ? "Main" : "Advanced"), c.topics.length ? many(c.topics.length, "sub-topic") : "whole chapter"].filter(Boolean).join(" · ")}
                    open={open}
                    onOpen={() => setChapterId(open ? null : c.chapter)}
                    stats={open ? statsRow([c]) : undefined}
                    tick={{ state: stateOf(keysOf(c)), onChange: () => toggle(keysOf(c)) }}
                    link={open ? <Link to={chapterPath(c.chapter)}>Read the idea</Link> : undefined}
                  />
                );
              })}
            </div>
          </>
        )}
        {chapter && chapter.topics.length > 0 && (
          <>
            <Branch from={chapterAt} count={chapter.topics.length} color={RED} />
            <RowName color={RED}>{describeChapter(chapter.chapter).title}: sub-topics</RowName>
            <div className={row}>
              {chapter.topics.map((t) => {
                const k = key(chapter.chapter, t.topic);
                return (
                  <Node
                    key={k}
                    color={DARK}
                    title={t.topic}
                    subtitle={`${many(sum(Object.values(t.levels)), "question")} · ${accuracy(t)}`}
                    tick={{ state: stateOf([k]), onChange: () => toggle([k]) }}
                  />
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
