import { useState } from "react";
import { Link, Navigate } from "react-router";
import { AREAS, describeChapter, type Track } from "../../shared/topics";
import { AreaIcon, ErrorText, ProgressBar } from "../components/ui";
import { chapterPath, practicePath, skippedOnboarding, useChapters, useProfile, type ProfileState } from "../lib/curriculum";
import type { Me } from "../App";

const TRACKS: [Track, string][] = [["both", "All"], ["main", "JEE Main"], ["advanced", "JEE Advanced"]];

const StartHere = ({ state }: { state: ProfileState }) => {
  if (!state.profile)
    return (
      <section className="card flex flex-wrap items-center justify-between gap-4 border-brand">
        <div>
          <h2 className="text-xl font-extrabold">Find where to start</h2>
          <p className="text-muted">Two minutes of questions, then three chapters picked for you.</p>
        </div>
        <Link to="/start" className="btn btn-brand">Start</Link>
      </section>
    );

  const [first, ...rest] = state.recommendations;
  if (!first) return null;
  const info = describeChapter(first.chapter);
  return (
    <section aria-labelledby="start-here">
      <div className="overflow-hidden rounded-3xl border-2 border-brand">
        <h2 id="start-here" className="bg-brand px-5 py-2 font-extrabold text-white">Your starting point</h2>
        <div className="flex flex-wrap items-center gap-4 p-5">
          <AreaIcon area={info.area} className="size-20" />
          <div className="min-w-48 flex-1">
            <h3 className="text-2xl font-extrabold">{info.title}</h3>
            <p className="text-muted">{first.reason}</p>
          </div>
          <Link to={chapterPath(first.chapter)} className="btn btn-quiet">Read the idea</Link>
          <Link to={practicePath(first.chapter, first.level)} className="btn btn-brand">Practise level {first.level}</Link>
        </div>
      </div>
      {rest.length > 0 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {rest.map((r) => (
            <li key={r.chapter}>
              <Link to={chapterPath(r.chapter)} className="card flex h-full items-center gap-3 hover:border-brand">
                <AreaIcon area={describeChapter(r.chapter).area} />
                <span>
                  <span className="block font-extrabold">Then {describeChapter(r.chapter).title}</span>
                  <span className="block text-sm text-muted">{r.reason}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link to="/start" className="mt-3 inline-block text-sm font-bold text-accent">Redo my starting check</Link>
    </section>
  );
};

export const Learn = ({ me }: { me: Me }) => {
  const { chapters, failed } = useChapters();
  const { state, failed: profileFailed } = useProfile();
  const [picked, setPicked] = useState<Track | null>(null);

  if (failed) return <ErrorText>Could not load your chapters. Refresh to try again.</ErrorText>;
  if (!chapters || (!state && !profileFailed)) return <p className="text-muted">Loading your path…</p>;
  if (state && !state.profile && chapters.length > 0 && !skippedOnboarding()) return <Navigate to="/start" replace />;

  const track = picked ?? state?.profile?.track ?? "both";
  const inTrack = chapters.filter((c) => track === "both" || c.exam === track || c.exam === null);
  const shown = inTrack.length ? inTrack : chapters;

  return (
    <div className="space-y-8">
      {state && <StartHere state={state} />}

      <section aria-labelledby="all-topics" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="all-topics" className="text-2xl font-extrabold">All topics</h2>
            <p className="text-sm text-muted">
              {me.questionsLeftToday === null ? "Unlimited questions today." : `${me.questionsLeftToday} free questions left today.`}
            </p>
          </div>
          <div role="group" aria-label="Exam" className="flex rounded-full bg-soft p-1">
            {TRACKS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={track === id} onClick={() => setPicked(id)} className={`cursor-pointer rounded-full px-3 py-1 text-sm font-bold ${track === id ? "bg-surface text-ink shadow-sm" : "text-muted"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {chapters.length === 0 && <p className="card">Questions are on the way.</p>}
        <div className="grid items-start gap-4 md:grid-cols-2">
          {AREAS.map((area) => {
            const list = shown.filter((c) => c.area === area.id);
            if (list.length === 0) return null;
            return (
              <article key={area.id} className="card p-3">
                <Link to={`/area/${area.id}`} className="flex items-center gap-4 rounded-2xl p-2 hover:bg-soft">
                  <AreaIcon area={area.id} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-extrabold">{area.title}</span>
                    <span className="block text-sm text-muted">{area.blurb}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-accent">Open ladder</span>
                </Link>
                <ul className="mt-2 space-y-2">
                  {list.map((c) => (
                    <li key={c.id}>
                      <Link to={chapterPath(c.id)} className="block rounded-2xl bg-soft px-4 py-3 hover:outline-2 hover:outline-brand">
                        <span className="flex justify-between gap-2 font-bold">
                          {c.title}
                          {track === "both" && c.exam && <span className="text-xs font-semibold text-muted">{c.exam === "main" ? "Main" : "Advanced"}</span>}
                        </span>
                        {c.passed.length > 0 && <ProgressBar value={c.passed.length / c.levels.length} label={`${c.title} levels passed`} className="mt-2 bg-surface" />}
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
