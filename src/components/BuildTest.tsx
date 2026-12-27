import { useEffect, useState } from "react";
import type { ChapterNode } from "../../worker/services/custom";
import { api, type ApiError } from "../lib/api";
import { needsPaid } from "../lib/curriculum";
import { LEVELS_PER_CHAPTER } from "../../worker/lib/levels";
import { SourcePicker, useSources } from "./SourcePicker";
import type { Started } from "./TimedTest";
import { picksFrom, questionsIn, TopicTree } from "./TopicTree";
import { ErrorText } from "./ui";

const COUNTS = [5, 10, 20, 30];
const LEVELS = Array.from({ length: LEVELS_PER_CHAPTER }, (_, i) => i + 1);

const PROBLEMS: Record<string, string> = {
  level_requires_paid: "Levels 3 and 4 need the Paid plan.",
  daily_limit_reached: "You've used today's free questions. Come back tomorrow or go Paid.",
  no_questions: "No questions match. Try another level or more sources.",
  bad_request: "Pick fewer sub-topics and try again.",
};

// The tree, and the test made from whatever is ticked in it.
export const BuildTest = ({ plan, track, onStart }: { plan: "free" | "paid"; track: "main" | "advanced" | "both"; onStart: (test: Started) => void }) => {
  const [chapters, setChapters] = useState<ChapterNode[] | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [count, setCount] = useState(10);
  const [level, setLevel] = useState<number | null>(null);
  const [sources, setSources] = useSources();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ chapters: ChapterNode[] }>("/api/tree")
      .then((r) => setChapters(r.chapters))
      .catch(() => setError("Could not load the tree. Refresh to try again."));
  }, []);

  if (!chapters) return error ? <ErrorText>{error}</ErrorText> : <p className="text-muted">Loading the tree…</p>;

  const other = track === "main" ? "(JEE Advanced)" : "(JEE Main)";
  const shown = track === "both" ? chapters : chapters.filter((c) => !c.chapter.endsWith(other));
  const picks = picksFrom(shown, ticked);
  const allowed = (n: number) => (level === null ? !needsPaid(plan, n) : n === level);
  const available = picks.reduce((total, pick) => {
    const chapter = shown.find((c) => c.chapter === pick.chapter)!;
    const topics = chapter.topics.filter((t) => pick.topic === null || t.topic === pick.topic);
    return total + topics.reduce((n, t) => n + questionsIn(t.levels, allowed), 0);
  }, 0);

  const start = async () => {
    setError(null);
    setBusy(true);
    try {
      onStart(await api<Started>("/api/custom/start", { body: { picks, count, level, sources } }));
    } catch (e) {
      setError(PROBLEMS[(e as ApiError).error] ?? "Could not start the test.");
    }
    setBusy(false);
  };

  const chip = (on: boolean) => `min-w-14 cursor-pointer rounded-2xl border-2 px-3 py-1.5 font-bold disabled:cursor-default disabled:opacity-40 ${on ? "border-brand bg-brand text-white" : "border-line"}`;

  return (
    <div className="space-y-4">
      <TopicTree chapters={shown} ticked={ticked} onTicked={setTicked} />
      <section aria-label="Your test" className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xl font-extrabold">Your test</h3>
          {picks.length > 0 && (
            <button type="button" onClick={() => setTicked(new Set())} className="cursor-pointer text-sm font-bold text-accent">Clear picks</button>
          )}
        </div>
        {picks.length === 0 ? (
          <p className="text-muted">Open a topic in the tree, then tick the chapters or sub-topics you want.</p>
        ) : (
          <>
            <ul className="flex flex-wrap gap-2">
              {picks.map((p) => (
                <li key={`${p.chapter} ${p.topic}`} className="rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent">
                  {p.chapter.replace(/ \(JEE (Main|Advanced)\)$/, "")}{p.topic === null ? " (all)" : `: ${p.topic}`}
                </li>
              ))}
            </ul>
            <div role="group" aria-label="Number of questions" className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-sm font-bold">Questions</span>
              {COUNTS.map((n) => (
                <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)} className={chip(count === n)}>{n}</button>
              ))}
            </div>
            <div role="group" aria-label="Level" className="flex flex-wrap items-center gap-2">
              <span className="w-24 text-sm font-bold">Level</span>
              <button type="button" aria-pressed={level === null} onClick={() => setLevel(null)} className={chip(level === null)}>Any</button>
              {LEVELS.map((n) => (
                <button key={n} type="button" aria-pressed={level === n} disabled={needsPaid(plan, n)} onClick={() => setLevel(n)} className={chip(level === n)}>{n}</button>
              ))}
            </div>
            <SourcePicker chosen={sources} onChange={setSources} />
          </>
        )}
        {error && <ErrorText>{error}</ErrorText>}
        <button type="button" onClick={start} disabled={picks.length === 0 || busy} className="btn btn-brand w-full">
          {picks.length === 0 ? "Start test" : `Start test (${available ? `${Math.min(count, available)} questions` : `up to ${count} questions`})`}
        </button>
      </section>
    </div>
  );
};
