import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, type ApiError } from "../lib/api";
import { Path } from "../components/Path";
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

const TITLES: Record<Track, string> = { main: "JEE Main", advanced: "JEE Advanced" };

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
  const [picked, setPicked] = useState<Partial<Record<Track, number>>>({});

  const load = () => api<State>("/api/ladder").then(setState).catch(() => setError("Could not load the tests."));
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
      <section className="card">
        <h2 className="text-2xl font-extrabold">{passed ? "Rung cleared! 🎉" : "So close. Try this rung again."}</h2>
        <p className="mt-2">{right} of {result.review.length} right · {result.score} out of {result.maxScore} marks</p>
        <button onClick={() => { setTest(null); setResult(null); }} className="mt-4 btn btn-brand">Back to mixed tests</button>
        <Link to={`/review/${test.attemptId}`} className="mt-4 ml-3 btn btn-quiet">Review answers</Link>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-extrabold">Mixed tests</h2>
      {state && (
        <p className="text-sm text-muted">
          {state.questions} questions from all chapters · {state.minutes} minutes · get {state.passPercent}% right to climb.
        </p>
      )}
      <SourcePicker chosen={sources} onChange={setSources} />
      {error && <p className="font-semibold text-bad">{error}</p>}
      <div className="grid items-start gap-6 md:grid-cols-2">
        {state &&
          (Object.keys(TITLES) as Track[]).map((track) => {
            const { unlocked, passed } = state.tracks[track];
            const rung = picked[track] ?? unlocked;
            return (
              <div key={track} className="space-y-3">
                <h3 className="rounded-2xl border-2 border-brand px-4 py-3 text-center font-extrabold shadow-[0_4px_0_var(--color-brand)]">{TITLES[track]}</h3>
                <Path
                  // Hardest on top, like a real ladder.
                  nodes={Array.from({ length: state.rungs }, (_, i) => state.rungs - i).map((n) => ({
                    key: String(n),
                    label: `Rung ${n}`,
                    state: passed.includes(n) ? "done" : n > unlocked ? "locked" : "current",
                  }))}
                  selected={String(rung)}
                  onSelect={(key) => setPicked((p) => ({ ...p, [track]: Number(key) }))}
                >
                  {rung > unlocked ? (
                    <p className="font-bold">Pass the rung below first.</p>
                  ) : (
                    <button type="button" onClick={() => begin(track, rung)} className="btn btn-brand w-full">Start rung {rung}</button>
                  )}
                </Path>
              </div>
            );
          })}
      </div>
    </section>
  );
};
