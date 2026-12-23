import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Maths } from "../lib/maths";
import { AnswerInput, type PublicQuestion } from "./AnswerInput";

const TYPE_NAMES = { single: "One correct", multiple: "Several correct", numerical: "Type a number", matching: "Matching" };

export type Started = { attemptId: string; questions: PublicQuestion[]; durationMinutes: number };
export type TestResult = { score: number; maxScore: number; review: { result: string }[] };

// A running timed test: answers are sent when the student submits or the time runs out.
export const TimedTest = ({ test, onDone }: { test: Started; onDone: (result: TestResult) => void }) => {
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [secondsLeft, setSecondsLeft] = useState(test.durationMinutes * 60);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async () => {
    if (sending) return;
    setSending(true);
    setFailed(false);
    try {
      for (const [questionId, selected] of Object.entries(answers)) {
        await api("/api/attempts/answer", { body: { attemptId: test.attemptId, questionId, selected } });
      }
      onDone(await api<TestResult>("/api/mock/submit", { body: { attemptId: test.attemptId } }));
    } catch {
      setSending(false);
      setFailed(true);
    }
  };

  useEffect(() => {
    if (secondsLeft <= 0) {
      void submit();
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft]);

  const left = Math.max(0, secondsLeft);
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between rounded bg-surface p-3 shadow-sm">
        <span className="font-mono text-lg">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>
        <button onClick={submit} disabled={sending} className="rounded bg-indigo-600 px-3 py-1 text-white disabled:opacity-50">Submit</button>
      </div>
      {failed && <p className="text-red-600 dark:text-red-400">Could not send your answers. Check your connection and press Submit again.</p>}
      {test.questions.map((q, i) => (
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
