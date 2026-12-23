import { useEffect, useState } from "react";
import { api, type ApiError } from "../lib/api";
import { SourcePicker, useSources } from "../components/SourcePicker";
import { TimedTest, type Started, type TestResult } from "../components/TimedTest";

type Track = "main" | "advanced";
type State = {
  questions: number;
  minutes: number;
  rungs: number;
  passPercent: number;
  tracks: Record<Track, { unlocked: number; passed: number[] }>;
};

const TITLES: Record<Track, string> = { main: "JEE Main ladder", advanced: "JEE Advanced ladder" };

const PROBLEMS: Record<string, string> = {
  level_locked: "Pass the rung below first.",
  level_requires_paid: "Rungs 3 and 4 need the Paid plan.",
  daily_limit_reached: "You've used today's free questions. Come back tomorrow or go Paid.",
  no_questions: "No questions from your chosen sources on this rung. Pick more sources.",
};

export const Ladder = () => {
  const [state, setState] = useState<State | null>(null);
  const [sources, setSources] = useSources();
  const [test, setTest] = useState<(Started & { track: Track; rung: number }) | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => api<State>("/api/ladder").then(setState).catch(() => setError("Could not load the ladder."));
  useEffect(() => {
    void load();
  }, []);

  const begin = async (track: Track, rung: number) => {
    setError(null);
    try {
      const data = await api<Started>("/api/ladder/start", { body: { exam: track, rung, sources } });
      setTest({ ...data, track, rung });
      setResult(null);
    } catch (e) {
      setError(PROBLEMS[(e as ApiError).error] ?? "Could not start the test.");
    }
  };

  if (test && !result) return <TimedTest test={test} onDone={(done) => { setResult(done); void load(); }} />;

  if (test && result && state) {
    const right = result.review.filter((r) => r.result === "correct").length;
    const passed = (100 * right) / result.review.length >= state.passPercent;
    return (
      <section className="rounded-lg bg-surface p-4 shadow-sm">
        <h2 className="text-xl font-semibold">{passed ? "Rung cleared! 🎉" : "So close. Try this rung again."}</h2>
        <p className="mt-2">{right} of {result.review.length} right · {result.score} out of {result.maxScore} marks</p>
        <button onClick={() => { setTest(null); setResult(null); }} className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white">Back to the ladder</button>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Ladder tests</h2>
      {state && (
        <p className="text-sm text-muted">
          {state.questions} questions from all chapters · {state.minutes} minutes · get {state.passPercent}% right to climb.
        </p>
      )}
      <SourcePicker chosen={sources} onChange={setSources} />
      {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
      {state &&
        (Object.keys(TITLES) as Track[]).map((track) => (
          <div key={track} className="rounded-lg bg-surface p-4 shadow-sm">
            <h3 className="font-semibold">{TITLES[track]}</h3>
            {/* Reversed so the hardest rung sits on top, like a real ladder. */}
            <ol className="mt-2 flex flex-col-reverse gap-2">
              {Array.from({ length: state.rungs }, (_, i) => i + 1).map((rung) => {
                const { unlocked, passed } = state.tracks[track];
                return (
                  <li key={rung}>
                    <button
                      onClick={() => begin(track, rung)}
                      disabled={rung > unlocked}
                      className="flex w-full justify-between rounded bg-soft px-3 py-2 text-left disabled:opacity-50"
                    >
                      <span>Rung {rung}</span>
                      <span>{passed.includes(rung) ? "✅ Cleared" : rung > unlocked ? "🔒" : "Start →"}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
    </section>
  );
};
