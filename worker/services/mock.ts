import type { Question, PublicQuestion, Plan } from "../../shared/types";
import { canStartMock, istMonth } from "../lib/entitlements";
import { EXAMS, examMarks, isExam, type Exam, type MarkResult } from "../lib/exams";
import type { Db } from "../db";
import { recordServed, type ServiceError } from "./practice";

// Starts a timed mock from a paper already drawn for the exam. Free users get one mock a month.
// Every served question is stored with no answer yet, so unanswered ones still count.
export const startMock = async (
  db: Db,
  paper: readonly Question[],
  userId: string,
  plan: Plan,
  exam: Exam,
  now: Date,
  newId: () => string = () => crypto.randomUUID(),
): Promise<{ attemptId: string; exam: Exam; questions: PublicQuestion[]; durationMinutes: number } | ServiceError> => {
  const month = istMonth(now);
  const usage = await db.first<{ mocks_started: number }>(
    "SELECT mocks_started FROM mock_usage WHERE user_id = ? AND month = ?",
    [userId, month],
  );
  if (!canStartMock(plan, usage?.mocks_started ?? 0)) return { status: 403, error: "mock_limit_reached" };
  if (paper.length === 0) return { status: 404, error: "no_questions" };

  const attemptId = newId();
  await db.run("INSERT INTO attempts (id, user_id, kind, exam, started_at) VALUES (?, ?, 'mock', ?, ?)", [
    attemptId,
    userId,
    exam,
    now.toISOString(),
  ]);
  await recordServed(db, attemptId, paper);
  await db.run(
    `INSERT INTO mock_usage (user_id, month, mocks_started) VALUES (?, ?, 1)
     ON CONFLICT (user_id, month) DO UPDATE SET mocks_started = mocks_started + 1`,
    [userId, month],
  );

  const questions = paper.map(({ answer: _answer, solution: _solution, ...rest }) => rest);
  return { attemptId, exam, questions, durationMinutes: EXAMS[exam].minutes };
};

type Review = { questionId: string; result: MarkResult; marks: number };

// Scores a finished mock. Served questions with no answer score 0.
export const submitMock = async (
  db: Db,
  bank: readonly Question[],
  userId: string,
  attemptId: string,
  now: Date,
): Promise<{ score: number; maxScore: number; review: Review[] } | ServiceError> => {
  const attempt = await db.first<{ user_id: string; kind: string; exam: string | null; submitted_at: string | null }>(
    "SELECT user_id, kind, exam, submitted_at FROM attempts WHERE id = ?",
    [attemptId],
  );
  if (!attempt || attempt.user_id !== userId || attempt.kind !== "mock") {
    return { status: 404, error: "attempt_not_found" };
  }
  if (attempt.submitted_at) return { status: 409, error: "attempt_finished" };

  const served = await db.all<{ question_id: string; selected: string | null }>(
    "SELECT question_id, selected FROM attempt_answers WHERE attempt_id = ? ORDER BY rowid",
    [attemptId],
  );
  const exam = isExam(attempt.exam) ? attempt.exam : null;
  let score = 0;
  let maxScore = 0;
  const review = served.map((row): Review => {
    const question = bank.find((q) => q.id === row.question_id);
    if (!question) return { questionId: row.question_id, result: "unanswered", marks: 0 };
    const { result, marks, max } = examMarks(exam, question, row.selected);
    score += marks;
    maxScore += max;
    return { questionId: row.question_id, result, marks };
  });

  // Grouped, to stay well inside the query limit. Part marks are stored as "wrong".
  for (const stored of ["correct", "wrong", "unanswered"]) {
    const ids = review.filter((r) => (r.result === "partial" ? "wrong" : r.result) === stored).map((r) => r.questionId);
    if (ids.length === 0) continue;
    await db.run(
      `UPDATE attempt_answers SET result = ? WHERE attempt_id = ? AND question_id IN (${ids.map(() => "?").join(", ")})`,
      [stored, attemptId, ...ids],
    );
  }
  await db.run("UPDATE attempts SET submitted_at = ?, score = ? WHERE id = ?", [now.toISOString(), score, attemptId]);
  return { score, maxScore, review };
};
