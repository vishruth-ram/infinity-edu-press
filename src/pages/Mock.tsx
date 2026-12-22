import { useEffect, useState } from "react";
import { api, type ApiError } from "../lib/api";
import { Maths } from "../lib/maths";

type PublicQuestion = { id: string; text: string; options: string[] | null };
type Started = { attemptId: string; questions: PublicQuestion[]; durationMinutes: number };

export const Mock = () => {
  const [started, setStarted] = useState<Started | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState<{ score: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const begin = async () => {
    setError(null);
    try {
      const data = await api<Started>("/api/mock/start", { body: {} });
      setStarted(data);
      setSecondsLeft(data.durationMinutes * 60);
      setAnswers({});
    } catch (e) {
      const err = e as ApiError;
      setError(err.error === "mock_limit_reached" ? "Free plan includes one mock a month. Go Paid for unlimited mocks." : "Could not start the mock.");
    }
  };

  useEffect(() => {
    if (!started || result) return;
    if (secondsLeft <= 0) {
      void submit();
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, secondsLeft, result]);

  const submit = async () => {
    if (!started) return;
    for (const [questionId, selected] of Object.entries(answers)) {
      await api("/api/attempts/answer", { body: { attemptId: started.attemptId, questionId, selected } });
    }
    const data = await api<{ score: number }>("/api/mock/submit", { body: { attemptId: started.attemptId } });
    setResult(data);
  };

  if (result) return <section className="rounded-lg bg-surface p-4 shadow-sm"><h2 className="text-xl font-semibold">Mock score: {result.score}</h2></section>;

  if (!started) {
    return (
      <section className="rounded-lg bg-surface p-4 shadow-sm">
        <h2 className="text-xl font-semibold">Mock test</h2>
        <p className="mt-2 text-sm text-muted">30 random questions from all chapters. Correct +4, wrong −1, unanswered 0.</p>
        <button onClick={begin} className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white">Start mock</button>
        {error && <p className="mt-3 text-red-600 dark:text-red-400">{error}</p>}
      </section>
    );
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between rounded bg-surface p-3 shadow-sm">
        <span className="font-mono text-lg">{minutes}:{seconds}</span>
        <button onClick={submit} className="rounded bg-indigo-600 px-3 py-1 text-white">Submit</button>
      </div>
      {started.questions.map((q, i) => (
        <div key={q.id} className="rounded bg-surface p-4 shadow-sm">
          <p className="text-sm text-muted">Q{i + 1}</p>
          <div><Maths text={q.text} /></div>
          <div className="mt-2 space-y-1">
            {(q.options ?? []).map((option) => (
              <label key={option} className="flex items-center gap-2">
                <input type="radio" name={q.id} checked={answers[q.id] === option} onChange={() => setAnswers((a) => ({ ...a, [q.id]: option }))} />
                <Maths text={option} />
              </label>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
};
