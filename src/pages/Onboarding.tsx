import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { AREAS, describeChapter, type Confidence, type Track } from "../../shared/topics";
import { confidenceFrom, nextQuestion, QUIZ_LENGTH } from "../../shared/placement";
import { gradeAnswer } from "../../worker/lib/grade";
import { AnswerInput } from "../components/AnswerInput";
import { AreaIcon, ErrorText, Focus } from "../components/ui";
import { api, type ApiError } from "../lib/api";
import { chapterPath, skipOnboarding, type ProfileState } from "../lib/curriculum";
import { Maths } from "../lib/maths";

const TRACKS: [Track, string, string][] = [
  ["main", "JEE Main", "Speed and accuracy across the syllabus."],
  ["advanced", "JEE Advanced", "Deeper, multi-step problems."],
  ["both", "Both", "Show me everything."],
];
const RESULTS: Record<Confidence, string> = { 1: "Needs work", 2: "Okay", 3: "Strong" };

type Step = "exam" | "quiz" | "result";

export const Onboarding = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("exam");
  const [track, setTrack] = useState<Track | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [result, setResult] = useState<ProfileState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const question = nextQuestion(results);

  const skip = () => {
    skipOnboarding();
    navigate("/");
  };

  const finish = async (all: boolean[]) => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/profile", { body: { track, confidence: confidenceFrom(all) } });
      skipOnboarding(); // answered: never bounce back here
      setResult(await api<ProfileState>("/api/profile"));
      setStep("result");
    } catch {
      setError("That didn't work. Check your connection and try again.");
    }
    setBusy(false);
  };

  const next = () => {
    if (!question) return;
    const all = [...results, gradeAnswer(question, answer) === "correct"];
    // The last answer is kept until it is saved, so a failed save can be retried.
    if (all.length === QUIZ_LENGTH) return void finish(all);
    setResults(all);
    setAnswer(null);
  };

  return (
    <Focus progress={step === "exam" ? 0.05 : step === "quiz" ? 0.1 + (0.85 * results.length) / QUIZ_LENGTH : 1} onClose={skipOnboarding}>
      <div key={step === "quiz" ? `q${results.length}` : step} className="step-in flex flex-1 flex-col gap-5">
        {step === "exam" && (
          <>
            <h1 className="text-3xl font-extrabold">Which exam are you preparing for?</h1>
            <p className="text-muted">Then ten quick questions. They get harder or easier as you go, and do not use your free questions for today.</p>
            {TRACKS.map(([id, title, about]) => (
              <button key={id} type="button" aria-pressed={track === id} onClick={() => setTrack(id)} className={`card cursor-pointer text-left ${track === id ? "border-brand bg-accent-soft" : "hover:border-edge"}`}>
                <span className="block text-lg font-extrabold">{title}</span>
                <span className="block text-muted">{about}</span>
              </button>
            ))}
          </>
        )}

        {step === "quiz" && question && (
          <>
            <p className="text-sm font-bold text-muted">
              Question {results.length + 1} of {QUIZ_LENGTH} · {AREAS.find((a) => a.id === question.area)!.title}
            </p>
            <div className="overflow-x-auto text-lg whitespace-pre-line"><Maths text={question.text} /></div>
            <AnswerInput key={question.id} question={question} value={answer} onChange={setAnswer} />
          </>
        )}

        {step === "result" && result && (
          <>
            <h1 className="text-3xl font-extrabold">Here's where you stand</h1>
            <ul className="card space-y-1">
              {AREAS.filter((a) => result.profile?.confidence[a.id]).map((a) => (
                <li key={a.id} className="flex justify-between gap-3">
                  <span className="font-bold">{a.title}</span>
                  <span className="text-muted">{RESULTS[result.profile!.confidence[a.id]!]}</span>
                </li>
              ))}
            </ul>
            <h2 className="text-xl font-extrabold">Start here:</h2>
            {result.recommendations.length === 0 && <p className="card">Questions are on the way. Your picks will appear on the home screen.</p>}
            <ol className="space-y-3">
              {result.recommendations.map((r, i) => (
                <li key={r.chapter}>
                  <Link to={chapterPath(r.chapter)} className={`card flex items-center gap-4 ${i === 0 ? "border-brand" : "hover:border-brand"}`}>
                    <AreaIcon area={describeChapter(r.chapter).area} />
                    <span>
                      <span className="block text-lg font-extrabold">{describeChapter(r.chapter).title}</span>
                      <span className="block text-muted">{r.reason}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </>
        )}

        {error && <ErrorText>{error}</ErrorText>}

        <div className="mt-auto flex flex-col gap-3 pt-4">
          {step === "exam" && <button type="button" disabled={!track} onClick={() => setStep("quiz")} className="btn">Continue</button>}
          {step === "quiz" && (
            <button type="button" disabled={busy} onClick={next} className="btn">
              {results.length + 1 === QUIZ_LENGTH ? "Finish" : answer ? "Next" : "I don't know"}
            </button>
          )}
          {step === "result" && <Link to="/" className="btn btn-brand">Go to my path</Link>}
          {step !== "result" && (
            <button type="button" onClick={skip} className="cursor-pointer text-sm font-bold text-muted">Skip for now</button>
          )}
        </div>
      </div>
    </Focus>
  );
};
