import { useState } from "react";
import { Link } from "react-router";
import { api, type ApiError } from "../lib/api";
import { EXAMS, type Exam } from "../../worker/lib/exams";
import { SourcePicker, useSources } from "../components/SourcePicker";
import { TimedTest, type Started, type TestResult } from "../components/TimedTest";

export const Mock = () => {
  const [started, setStarted] = useState<Started | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sources, setSources] = useSources();

  const begin = async (exam: Exam) => {
    setError(null);
    try {
      setStarted(await api<Started>("/api/mock/start", { body: { exam, sources } }));
    } catch (e) {
      const err = e as ApiError;
      setError(err.error === "mock_limit_reached" ? "Free plan includes one mock a month. Go Paid for unlimited mocks." : err.error === "no_questions" ? "No questions for this exam from your chosen sources." : "Could not start the mock.");
    }
  };

  if (result) return <section className="card"><h2 className="text-2xl font-extrabold">Mock score: {result.score} out of {result.maxScore}</h2>{started && <Link to={`/review/${started.attemptId}`} className="mt-4 btn btn-brand">Review answers</Link>}</section>;
  if (started) return <TimedTest test={started} onDone={setResult} />;

  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-extrabold">Mock tests</h2>
      <SourcePicker chosen={sources} onChange={setSources} />
      {(Object.keys(EXAMS) as Exam[]).map((exam) => {
        const { title, sections, minutes, marking } = EXAMS[exam];
        const count = sections.reduce((total, section) => total + section.count, 0);
        return (
          <div key={exam} className="card">
            <h3 className="text-lg font-extrabold">{title}</h3>
            <p className="mt-1 text-sm text-muted">{count} maths questions · {minutes} minutes</p>
            <p className="mt-1 text-sm text-muted">{marking}</p>
            <button onClick={() => begin(exam)} className="mt-3 btn btn-brand">
              Start {title}
            </button>
          </div>
        );
      })}
      <Link to="/ladder" className="card block hover:border-brand">
        <span className="block text-lg font-extrabold">Mixed tests</span>
        <span className="block text-sm text-muted">Short timed tests across all chapters, easy to hard.</span>
      </Link>
      {error && <p className="font-semibold text-bad">{error}</p>}
    </section>
  );
};
