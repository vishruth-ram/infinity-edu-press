import type { Question, PublicQuestion, Plan } from "../../shared/types";
import { canStartMock, istMonth, MAX_QUESTIONS_PER_SESSION } from "../lib/entitlements";
import { scoreAnswers, type AnswerResult } from "../lib/scoring";
import { sampleRandom, type Rng } from "../lib/sample";
import type { Db } from "../db";
import { gradeAnswer } from "../lib/grade";
import type { ServiceError } from "./practice";

export const MOCK_QUESTION_COUNT = 30;
export const MOCK_MINUTES_PER_QUESTION = 3;

// Starts a timed mock across all chapters. Free users get one mock a month.
// Every served question is stored with no answer yet, so unanswered ones still count.
export const startMock = async (
  db: Db,
  bank: readonly Question[],
  userId: string,
  plan: Plan,
  now: Date,
  rng: Rng = Math.random,
  newId: () => string = () => crypto.randomUUID(),
): Promise<{ attemptId: string; questions: PublicQuestion[]; durationMinutes: number } | ServiceError> => {
  const month = istMonth(now);
  const usage = await db.first<{ mocks_started: number }>(
    "SELECT mocks_started FROM mock_usage WHERE user_id = ? AND month = ?",
    [userId, month],
  );
  if (!canStartMock(plan, usage?.mocks_started ?? 0)) return { status: 403, error: "mock_limit_reached" };

  if (bank.length === 0) return { status: 404, error: "no_questions" };

  const picked = sampleRandom(bank, Math.min(MOCK_QUESTION_COUNT, MAX_QUESTIONS_PER_SESSION), rng);
  const attemptId = newId();
  await db.run("INSERT INTO attempts (id, user_id, kind, started_at) VALUES (?, ?, 'mock', ?)", [
    attemptId,
    userId,
    now.toISOString(),
  ]);
  for (const question of picked) {
    await db.run("INSERT INTO attempt_answers (attempt_id, question_id) VALUES (?, ?)", [attemptId, question.id]);
  }
  await db.run(
    `INSERT INTO mock_usage (user_id, month, mocks_started) VALUES (?, ?, 1)
     ON CONFLICT (user_id, month) DO UPDATE SET mocks_started = mocks_started + 1`,
    [userId, month],
  );

  const questions = picked.map(({ answer: _answer, solution: _solution, ...rest }) => rest);
  return { attemptId, questions, durationMinutes: picked.length * MOCK_MINUTES_PER_QUESTION };
};

// Scores a finished mock. Served questions with no answer score 0.
export const submitMock = async (
  db: Db,
  bank: readonly Question[],
  userId: string,
  attemptId: string,
  now: Date,
): Promise<{ score: number; review: { questionId: string; result: AnswerResult }[] } | ServiceError> => {
  const attempt = await db.first<{ user_id: string; kind: string; submitted_at: string | null }>(
    "SELECT user_id, kind, submitted_at FROM attempts WHERE id = ?",
    [attemptId],
  );
  if (!attempt || attempt.user_id !== userId || attempt.kind !== "mock") {
    return { status: 404, error: "attempt_not_found" };
  }
  if (attempt.submitted_at) return { status: 409, error: "attempt_finished" };

  const served = await db.all<{ question_id: string; selected: string | null }>(
    "SELECT question_id, selected FROM attempt_answers WHERE attempt_id = ?",
    [attemptId],
  );
  const review = served.map((row) => {
    const question = bank.find((q) => q.id === row.question_id);
    const result: AnswerResult = question ? gradeAnswer(question, row.selected) : "unanswered";
    return { questionId: row.question_id, result };
  });
  const score = scoreAnswers(review.map((r) => r.result));

  await db.run("UPDATE attempts SET submitted_at = ?, score = ? WHERE id = ?", [now.toISOString(), score, attemptId]);
  return { score, review };
};
