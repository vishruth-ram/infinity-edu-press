import { useEffect, useState } from "react";
import { Maths } from "../lib/maths";
import { AnswerInput, type PublicQuestion } from "./AnswerInput";
import { submitTest } from "../lib/tests";
import { ErrorText, ProgressBar } from "./ui";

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
      onDone(await submitTest(test.attemptId, answers));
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
      <div className="card flex flex-wrap items-center gap-4 py-3">
        <span className="text-xl font-extrabold tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>
        <ProgressBar value={Object.values(answers).filter(Boolean).length / test.questions.length} label="Questions answered" className="min-w-32 flex-1" />
      </div>
      {test.questions.map((q, i) => (
        <div key={q.id} className="card">
          {/* Types are mixed and marked differently, so each question says which it is. */}
          <p className="text-sm font-bold text-muted">Q{i + 1} · {TYPE_NAMES[q.type]}</p>
          <div className="overflow-x-auto whitespace-pre-line"><Maths text={q.text} /></div>
          <div className="mt-2">
            <AnswerInput question={q} value={answers[q.id] ?? null} onChange={(value) => setAnswers((a) => ({ ...a, [q.id]: value }))} />
          </div>
        </div>
      ))}
      {failed && <ErrorText>Could not send your answers. Check your connection and press Submit again.</ErrorText>}
      <button type="button" onClick={submit} disabled={sending} className="btn btn-brand w-full">Submit test</button>
    </section>
  );
};
