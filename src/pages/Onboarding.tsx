import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { AREAS, describeChapter, type AreaId, type Confidence, type Track } from "../../shared/topics";
import { AnswerInput, type PublicQuestion } from "../components/AnswerInput";
import { AreaIcon, ErrorText, Focus } from "../components/ui";
import { api, type ApiError } from "../lib/api";
import { chapterPath, skipOnboarding, useChapters, useProfile, type ProfileState } from "../lib/curriculum";
import { Maths } from "../lib/maths";
import { submitTest } from "../lib/tests";

const TRACKS: [Track, string, string][] = [
  ["main", "JEE Main", "Speed and accuracy across the syllabus."],
  ["advanced", "JEE Advanced", "Deeper, multi-step problems."],
  ["both", "Both", "Show me everything."],
];
const RATINGS: [Confidence, string][] = [[1, "Lost"], [2, "Okay"], [3, "Confident"]];

type Step = "exam" | "rate" | "offer" | "check" | "result";
const PROGRESS: Record<Step, number> = { exam: 0.1, rate: 0.35, offer: 0.6, check: 0.6, result: 1 };

export const Onboarding = () => {
  const navigate = useNavigate();
  const { chapters } = useChapters();
  const { state } = useProfile();
  const [step, setStep] = useState<Step>("exam");
  const [track, setTrack] = useState<Track | null>(null);
  const [confidence, setConfidence] = useState<Partial<Record<AreaId, Confidence>>>({});
  const [check, setCheck] = useState<{ attemptId: string; questions: PublicQuestion[] } | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [score, setScore] = useState<{ right: number; total: number } | null>(null);
  const [result, setResult] = useState<ProfileState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const areas = AREAS.filter((a) => chapters?.some((c) => c.area === a.id));
  const question = check?.questions[index];

  const skip = () => {
    skipOnboarding();
    navigate("/");
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      const code = (e as ApiError).error;
      setError(code === "check_done_today" ? "You've done today's check. Try again tomorrow, or see your chapters now." : code === "no_questions" ? "There are no questions to check you with yet." : "That didn't work. Check your connection and try again.");
    }
    setBusy(false);
  };

  const finish = async () => {
    setResult(await api<ProfileState>("/api/profile"));
    setStep("result");
  };

  const saveRatings = () =>
    run(async () => {
      await api("/api/profile", { body: { track, confidence } });
      skipOnboarding(); // answered: never bounce back here
      setStep("offer");
    });

  const startCheck = () =>
    run(async () => {
      setCheck(await api("/api/onboarding/check", { body: { track } }));
      setIndex(0);
      setStep("check");
    });

  const nextQuestion = () =>
    run(async () => {
      if (!check) return;
      if (index + 1 < check.questions.length) return setIndex(index + 1);
      const marked = await submitTest(check.attemptId, answers);
      setScore({ right: marked.review.filter((r) => r.result === "correct").length, total: marked.review.length });
      await finish();
    });

  return (
    <Focus progress={step === "check" && check ? 0.6 + (0.35 * index) / check.questions.length : PROGRESS[step]} onClose={skipOnboarding}>
      <div key={step === "check" ? `q${index}` : step} className="step-in flex flex-1 flex-col gap-5">
        {step === "exam" && (
          <>
            <h1 className="text-3xl font-extrabold">Which exam are you preparing for?</h1>
            <p className="text-muted">We'll use a few answers to pick your first chapters.</p>
            {TRACKS.map(([id, title, about]) => (
              <button key={id} type="button" aria-pressed={track === id} onClick={() => setTrack(id)} className={`card cursor-pointer text-left ${track === id ? "border-brand bg-accent-soft" : "hover:border-edge"}`}>
                <span className="block text-lg font-extrabold">{title}</span>
                <span className="block text-muted">{about}</span>
              </button>
            ))}
          </>
        )}

        {step === "rate" && (
          <>
            <h1 className="text-3xl font-extrabold">How do these feel right now?</h1>
            <p className="text-muted">A guess is fine. Anything you leave counts as okay.</p>
            {areas.map((a) => (
              <fieldset key={a.id} className="card flex flex-wrap items-center gap-3">
                <legend className="sr-only">{a.title}</legend>
                <AreaIcon area={a.id} />
                <span className="min-w-40 flex-1 font-extrabold">{a.title}</span>
                <span className="flex gap-2">
                  {RATINGS.map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={confidence[a.id] === value} onClick={() => setConfidence({ ...confidence, [a.id]: value })} className={`cursor-pointer rounded-full border-2 px-3 py-1.5 text-sm font-bold ${confidence[a.id] === value ? "border-brand bg-brand text-white" : "border-line"}`}>
                      {label}
                    </button>
                  ))}
                </span>
              </fieldset>
            ))}
          </>
        )}

        {step === "offer" && (
          <>
            <h1 className="text-3xl font-extrabold">Want a quick check?</h1>
            <p className="text-muted">Up to 10 easy questions from different topics. It makes your picks much better, and it does not use your free questions for today.</p>
          </>
        )}

        {step === "check" && question && check && (
          <>
            <p className="text-sm font-bold text-muted">Question {index + 1} of {check.questions.length}</p>
            <div className="overflow-x-auto text-lg whitespace-pre-line"><Maths text={question.text} /></div>
            <AnswerInput key={question.id} question={question} value={answers[question.id] ?? null} onChange={(value) => setAnswers((a) => ({ ...a, [question.id]: value }))} />
          </>
        )}

        {step === "result" && result && (
          <>
            <h1 className="text-3xl font-extrabold">{score ? `You got ${score.right} of ${score.total}. Start here:` : "Start here:"}</h1>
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
          {step === "exam" && <button type="button" disabled={!track} onClick={() => setStep("rate")} className="btn">Continue</button>}
          {step === "rate" && <button type="button" disabled={busy} onClick={saveRatings} className="btn">Continue</button>}
          {step === "offer" && (
            <>
              <button type="button" disabled={busy || state?.checkAvailable === false} onClick={startCheck} className="btn btn-brand">
                {state?.checkAvailable === false ? "Today's check is done" : "Take the quick check"}
              </button>
              <button type="button" disabled={busy} onClick={() => run(finish)} className="btn btn-quiet">Show my chapters now</button>
            </>
          )}
          {step === "check" && question && (
            <button type="button" disabled={busy} onClick={nextQuestion} className="btn">
              {index + 1 === check?.questions.length ? "Finish" : answers[question.id] ? "Next" : "I don't know"}
            </button>
          )}
          {step === "result" && <Link to="/" className="btn btn-brand">Go to my path</Link>}
          {(step === "exam" || step === "rate") && (
            <button type="button" onClick={skip} className="cursor-pointer text-sm font-bold text-muted">Skip for now</button>
          )}
        </div>
      </div>
    </Focus>
  );
};
