import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { describeChapter } from "../../shared/topics";
import type { Review as TestReview, ReviewQuestion } from "../../worker/services/custom";
import type { AiMessage, Usage } from "../../worker/services/ai";
import { AI_NOTE, AI_PROBLEMS, AskDoubt } from "../components/AskDoubt";
import { ErrorText, ProgressBar } from "../components/ui";
import { api, type ApiError } from "../lib/api";
import { Maths } from "../lib/maths";

type Data = TestReview & { ai: { usage: Usage; messages: AiMessage[] } };
const RESULTS = { correct: ["Correct", "text-go", "border-go"], wrong: ["Wrong", "text-bad", "border-bad"], unanswered: ["Skipped", "text-muted", "border-line"] } as const;

const Options = ({ q }: { q: ReviewQuestion }) => (
  <ul className="mt-2 space-y-2">
    {q.options!.map((option, i) => {
      const letter = String.fromCharCode(65 + i);
      const right = q.answer.split(",").includes(letter);
      const chosen = q.selected?.split(",").includes(letter);
      return (
        <li key={letter} className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 px-4 py-2 ${right ? "border-go" : chosen ? "border-bad" : "border-line"}`}>
          <span className="font-semibold">{letter}</span>
          <span className="min-w-0 flex-1 overflow-x-auto"><Maths text={option} /></span>
          {chosen && <span className="text-sm font-bold">Your pick</span>}
          {right && <span className="text-sm font-bold text-go">Correct</span>}
        </li>
      );
    })}
  </ul>
);

export const Review = () => {
  const { attempt = "" } = useParams();
  const [data, setData] = useState<Data | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Data>(`/api/review?attempt=${encodeURIComponent(attempt)}`)
      .then((r) => {
        setData(r);
        setUsage(r.ai.usage);
        setAnalysis(r.ai.messages.find((m) => m.questionId === null)?.answer ?? null);
      })
      .catch(() => setError("Could not load this review."));
  }, [attempt]);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!data || !usage) return <p className="text-muted">Loading your review…</p>;

  const analyse = async () => {
    setBusy(true);
    setAiError(null);
    try {
      const result = await api<{ answer: string; usage: Usage }>("/api/ai/analysis", { body: { attemptId: attempt } });
      setAnalysis(result.answer);
      setUsage(result.usage);
    } catch (e) {
      setAiError(AI_PROBLEMS[(e as ApiError).error] ?? "Could not make the analysis. Try again.");
    }
    setBusy(false);
  };

  const left = Math.max(0, usage.analyses.limit - usage.analyses.used);

  return (
    <div className="space-y-6">
      <header className="card">
        <h1 className="text-3xl font-extrabold">Your analysis</h1>
        <p className="mt-1 text-lg">
          {data.correct} of {data.questions.length} right{data.score === null ? "" : ` · ${data.score} marks`}
        </p>
        <ul className="mt-4 space-y-3">
          {data.topics.map((t) => (
            <li key={`${t.chapter} ${t.topic}`}>
              <p className="flex justify-between gap-3 text-sm font-bold">
                <span>{describeChapter(t.chapter).title}: {t.topic}</span>
                <span className="shrink-0">{t.correct}/{t.total}</span>
              </p>
              <ProgressBar value={t.correct / t.total} label={`${t.topic} score`} />
            </li>
          ))}
        </ul>
      </header>

      <section aria-labelledby="ai-analysis" className="card space-y-2">
        <h2 id="ai-analysis" className="text-xl font-extrabold">AI analysis</h2>
        {analysis ? (
          <div className="overflow-x-auto whitespace-pre-line"><Maths text={analysis} /></div>
        ) : (
          <button type="button" onClick={analyse} disabled={busy || left === 0} className="btn btn-brand">{busy ? "Thinking…" : "Get AI analysis"}</button>
        )}
        <p className="text-xs text-muted">{left} analyses left this month. {AI_NOTE}</p>
        {aiError && <ErrorText>{aiError}</ErrorText>}
      </section>

      <h2 className="text-2xl font-extrabold">Every question</h2>
      {data.questions.map((q, i) => {
        const [label, text, border] = RESULTS[q.result];
        return (
          <article key={q.id} className={`card ${border}`}>
            <p className="text-sm font-bold text-muted">Q{i + 1} · {q.topic} · level {q.level} · <span className={text}>{label}</span></p>
            <div className="mt-1 overflow-x-auto whitespace-pre-line"><Maths text={q.text} /></div>
            {q.options ? <Options q={q} /> : <p className="mt-2 font-semibold">You typed: {q.selected ?? "nothing"} · Answer: {q.answer}</p>}
            <h3 className="mt-4 font-extrabold">Solution</h3>
            <div className="overflow-x-auto whitespace-pre-line"><Maths text={q.solution || "No worked solution for this one."} /></div>
            <AskDoubt attemptId={data.attemptId} questionId={q.id} history={data.ai.messages.filter((m) => m.questionId === q.id)} usage={usage.doubts} onUsage={setUsage} />
          </article>
        );
      })}
      <Link to="/" className="btn btn-brand w-full">Back to the tree</Link>
    </div>
  );
};
