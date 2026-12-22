import { useEffect, useState } from "react";
import { api, type ApiError } from "../lib/api";
import { EXAMS, type Exam } from "../../worker/lib/exams";
import { Maths } from "../lib/maths";
import { AnswerInput, type PublicQuestion } from "../components/AnswerInput";

const TYPE_NAMES = { single: "One correct", multiple: "Several correct", numerical: "Type a number", matching: "Matching" };

type Started = { attemptId: string; exam: Exam; questions: PublicQuestion[]; durationMinutes: number };

export const Mock = () => {
  const [started, setStarted] = useState<Started | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState<{ score: number; maxScore: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const begin = async (exam: Exam) => {
    setError(null);
    try {
      const data = await api<Started>("/api/mock/start", { body: { exam } });
      setStarted(data);
      setSecondsLeft(data.durationMinutes * 60);
      setAnswers({});
    } catch (e) {
      const err = e as ApiError;
      setError(err.error === "mock_limit_reached" ? "Free plan includes one mock a month. Go Paid for unlimited mocks." : err.error === "no_questions" ? "Questions for this exam are on the way." : "Could not start the mock.");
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
    const data = await api<{ score: number; maxScore: number }>("/api/mock/submit", { body: { attemptId: started.attemptId } });
    setResult(data);
  };

  if (result) return <section className="rounded-lg bg-surface p-4 shadow-sm"><h2 className="text-xl font-semibold">Mock score: {result.score} out of {result.maxScore}</h2></section>;

  if (!started) {
    return (
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Mock tests</h2>
        {(Object.keys(EXAMS) as Exam[]).map((exam) => {
          const { title, sections, minutes, marking } = EXAMS[exam];
          const count = sections.reduce((total, section) => total + section.count, 0);
          return (
            <div key={exam} className="rounded-lg bg-surface p-4 shadow-sm">
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{count} maths questions · {minutes} minutes</p>
              <p className="mt-1 text-sm text-muted">{marking}</p>
              <button onClick={() => begin(exam)} className="mt-3 rounded bg-indigo-600 px-4 py-2 text-white">
                Start {title}
              </button>
            </div>
          );
        })}
        {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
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
          {/* Types are mixed and marked differently, so each question says which it is. */}
          <p className="text-sm text-muted">Q{i + 1} · {TYPE_NAMES[q.type]}</p>
          <div className="overflow-x-auto whitespace-pre-line"><Maths text={q.text} /></div>
          <div className="mt-2">
            <AnswerInput question={q} value={answers[q.id] ?? null} onChange={(value) => setAnswers((a) => ({ ...a, [q.id]: value }))} />
          </div>
        </div>
      ))}
    </section>
  );
};
