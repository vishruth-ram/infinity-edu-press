import { useState } from "react";
import { Link, useParams } from "react-router";
import { shownAnswer } from "../../shared/options";
import { api, type ApiError } from "../lib/api";
import { Maths } from "../lib/maths";
import { AnswerInput, type PublicQuestion } from "../components/AnswerInput";
import { SourcePicker, useSources } from "../components/SourcePicker";
import { AskDoubt } from "../components/AskDoubt";
import { ErrorText, Focus } from "../components/ui";
import { chapterPath } from "../lib/curriculum";
import { describeChapter } from "../../shared/topics";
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
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useState({ correct: 0, answered: 0 });

  const start = async () => {
    setError(null);
    try {
      const data = await api<{ attemptId: string; questions: PublicQuestion[] }>("/api/practice/start", {
        body: { chapter, level: Number(level), count, sources },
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

  const id = chapter; // the router has already decoded it
  const back = chapterPath(id);
  const { title } = describeChapter(id);
  const question = session?.questions[index];

  const answer = async () => {
    if (selected === null || !session || !question) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api<Feedback>("/api/attempts/answer", {
        body: { attemptId: session.attemptId, questionId: question.id, selected },
      });
      setFeedback(data);
      setScore((s) => ({ correct: s.correct + (data.result === "correct" ? 1 : 0), answered: s.answered + 1 }));
    } catch {
      setError("Could not check your answer. Try again.");
    }
    setBusy(false);
  };

  const next = () => {
    setFeedback(null);
    setSelected(null);
    setError(null);
    setIndex((i) => i + 1);
  };

  if (!session) {
    return (
      <Focus progress={0} close={back}>
        <div className="flex flex-1 flex-col gap-4">
          <h1 className="text-3xl font-extrabold text-balance">{title}, level {level}</h1>
          <SourcePicker chosen={sources} onChange={setSources} />
          <p className="font-bold">How many questions?</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((n) => (
              <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)} className={`min-w-16 cursor-pointer rounded-2xl border-2 px-4 py-2 font-bold ${count === n ? "border-brand bg-brand text-white" : "border-line"}`}>
                {n}
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={50}
              value={count}
              onChange={(e) => setCount(Math.min(50, Math.max(1, Number(e.target.value) || 1)))}
              className="w-24 rounded-2xl border-2 border-line bg-surface px-3 py-2"
              aria-label="Custom number of questions"
            />
          </div>
          {me.questionsLeftToday !== null && <p className="text-sm text-muted">{me.questionsLeftToday} free questions left today.</p>}
          {error && <ErrorText>{error}</ErrorText>}
          <button type="button" onClick={start} className="btn btn-brand mt-auto">Start</button>
        </div>
      </Focus>
    );
  }

  if (!question) {
    return (
      <Focus progress={1} close={back}>
        <div className="step-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <h1 className="text-4xl font-extrabold">Done!</h1>
          <p className="text-xl">You got {score.correct} of {score.answered} right.</p>
          <button type="button" onClick={() => setSession(null)} className="btn btn-brand">Practise again</button>
          <Link to={back} className="btn btn-quiet">Back to the chapter</Link>
        </div>
      </Focus>
    );
  }

  return (
    <Focus progress={(index + (feedback ? 1 : 0)) / session.questions.length} close={back}>
      <div key={question.id} className="step-in flex flex-1 flex-col gap-5">
        <p className="text-sm font-bold text-muted">Question {index + 1} of {session.questions.length}</p>
        <div className="overflow-x-auto text-lg whitespace-pre-line"><Maths text={question.text} /></div>
        <AnswerInput key={question.id} question={question} value={selected} onChange={setSelected} disabled={feedback !== null} />
        {feedback && (
          <div role="status" className={`rounded-3xl border-2 p-5 ${feedback.result === "correct" ? "border-go" : "border-bad"}`}>
            <p className={`text-lg font-extrabold ${feedback.result === "correct" ? "text-go" : "text-bad"}`}>
              {feedback.result === "correct" ? "Correct! +4" : `Not quite. Answer: ${shownAnswer(feedback.answer, question.order)}`}
            </p>
            <div className="mt-2 overflow-x-auto whitespace-pre-line"><Maths text={feedback.solution} /></div>
            <AskDoubt attemptId={session.attemptId} questionId={question.id} />
          </div>
        )}
        {error && <ErrorText>{error}</ErrorText>}
        {feedback ? (
          <button type="button" onClick={next} className="btn btn-brand mt-auto">Continue</button>
        ) : (
          <button type="button" onClick={answer} disabled={selected === null || busy} className="btn mt-auto">Check</button>
        )}
      </div>
    </Focus>
  );
};
