import { useState } from "react";
import { useParams } from "react-router";
import { shownAnswer } from "../../shared/options";
import { api, type ApiError } from "../lib/api";
import { Maths } from "../lib/maths";
import { AnswerInput, type PublicQuestion } from "../components/AnswerInput";
import { SourcePicker, useSources } from "../components/SourcePicker";
import type { Me } from "../App";

type Feedback = { result: "correct" | "wrong" | "unanswered"; answer: string; solution: string };
const PRESETS = [5, 10, 20, 30];

export const Practice = ({ me, onUsed }: { me: Me; onUsed: () => void }) => {
  const { chapter = "", level = "1" } = useParams();
  const [count, setCount] = useState(10);
  const [sources, setSources] = useSources();
  const [session, setSession] = useState<{ attemptId: string; questions: PublicQuestion[] } | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState({ correct: 0, answered: 0 });

  const start = async () => {
    setError(null);
    try {
      const data = await api<{ attemptId: string; questions: PublicQuestion[] }>("/api/practice/start", {
        body: { chapter: decodeURIComponent(chapter), level: Number(level), count, sources },
      });
      setSession(data);
      setIndex(0);
      setScore({ correct: 0, answered: 0 });
      onUsed();
    } catch (e) {
      const err = e as ApiError;
      setError(err.error === "daily_limit_reached" ? "You've used today's free questions. Come back tomorrow or go Paid." : err.error === "level_locked" ? "This level is locked. Pass the previous level first." : err.error === "level_requires_paid" ? "This level needs the Paid plan." : err.error === "no_questions" ? "No questions from your chosen sources at this level. Pick more sources." : "Could not start. Try again.");
    }
  };

  if (!session) {
    return (
      <section className="rounded-lg bg-surface p-4 shadow-sm">
        <h2 className="text-xl font-semibold">{decodeURIComponent(chapter)} · Level {level}</h2>
        <SourcePicker chosen={sources} onChange={setSources} />
        <p className="mt-2 text-sm text-muted">How many questions?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map((n) => (
            <button key={n} onClick={() => setCount(n)} className={`rounded px-3 py-1 ${count === n ? "bg-indigo-600 text-white" : "bg-soft"}`}>
              {n}
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(e) => setCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
            className="w-20 rounded border border-line px-2 py-1"
            aria-label="Custom number of questions"
          />
        </div>
        {me.questionsLeftToday !== null && <p className="mt-3 text-sm text-muted">{me.questionsLeftToday} free questions left today.</p>}
        <button onClick={start} className="mt-4 rounded bg-indigo-600 px-4 py-2 font-semibold text-white">Start</button>
        {error && <p className="mt-3 text-red-600 dark:text-red-400">{error}</p>}
      </section>
    );
  }

  const question = session.questions[index];
  if (!question) {
    return (
      <section className="rounded-lg bg-surface p-4 shadow-sm">
        <h2 className="text-xl font-semibold">Done!</h2>
        <p className="mt-2">You got {score.correct} of {score.answered} right.</p>
        <button onClick={() => setSession(null)} className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white">Practise again</button>
      </section>
    );
  }

  const answer = async () => {
    if (selected === null) return;
    const data = await api<Feedback>("/api/attempts/answer", {
      body: { attemptId: session.attemptId, questionId: question.id, selected },
    });
    setFeedback(data);
    setScore((s) => ({ correct: s.correct + (data.result === "correct" ? 1 : 0), answered: s.answered + 1 }));
  };

  const next = () => {
    setFeedback(null);
    setSelected(null);
    setIndex((i) => i + 1);
  };

  return (
    <section className="rounded-lg bg-surface p-4 shadow-sm">
      <p className="text-sm text-muted">Question {index + 1} of {session.questions.length}</p>
      <div className="mt-2 overflow-x-auto whitespace-pre-line text-lg"><Maths text={question.text} /></div>
      <div className="mt-4">
        <AnswerInput key={question.id} question={question} value={selected} onChange={setSelected} disabled={feedback !== null} />
      </div>
      {!feedback && (
        <button onClick={answer} disabled={selected === null} className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">
          Check answer
        </button>
      )}
      {feedback && (
        <div className="mt-4 rounded bg-soft p-3">
          <p className="font-semibold">{feedback.result === "correct" ? "Correct! +4" : `Not quite. Answer: ${shownAnswer(feedback.answer, question.order)}`}</p>
          <div className="mt-2 overflow-x-auto whitespace-pre-line text-sm"><Maths text={feedback.solution} /></div>
          <button onClick={next} className="mt-3 rounded bg-indigo-600 px-4 py-2 text-white">Next</button>
        </div>
      )}
    </section>
  );
};
