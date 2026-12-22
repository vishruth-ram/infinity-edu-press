import type { Question, PublicQuestion, Plan } from "../../shared/types";
import { shuffledOrder } from "../../shared/options";
import { canAccessLevel, questionsLeftToday, MAX_QUESTIONS_PER_SESSION } from "../lib/entitlements";
import { sampleRandom, type Rng } from "../lib/sample";
import type { Db } from "../db";
import { gradeAnswer } from "../lib/grade";
import type { AnswerResult } from "../lib/scoring";

export type ServiceError = { status: number; error: string };
export const isServiceError = (value: unknown): value is ServiceError =>
  typeof value === "object" && value !== null && "status" in value && "error" in value;

// What the student gets: no answer or solution, and the choices in a fresh random order.
export const toPublic = ({ answer: _answer, solution, ...rest }: Question): PublicQuestion =>
  rest.options ? { ...rest, order: shuffledOrder(rest.options, solution) } : rest;

// One statement per 45 questions: the free plan allows only 50 queries in a request.
export const recordServed = async (db: Db, attemptId: string, questions: readonly { id: string }[]) => {
  for (let i = 0; i < questions.length; i += 45) {
    const group = questions.slice(i, i + 45);
    await db.run(
      `INSERT INTO attempt_answers (attempt_id, question_id) VALUES ${group.map(() => "(?, ?)").join(", ")}`,
      group.flatMap((q) => [attemptId, q.id]),
    );
  }
};

export type StartInput = { chapter: string; level: number; count: number };

// Starts a practice session: checks the plan's daily limit, draws random questions,
// and records the usage. Answers and solutions are never sent here.
export const startPractice = async (
  db: Db,
  bank: readonly Question[],
  userId: string,
  plan: Plan,
  input: StartInput,
  today: string,
  rng: Rng = Math.random,
  newId: () => string = () => crypto.randomUUID(),
  now: Date = new Date(),
): Promise<{ attemptId: string; questions: PublicQuestion[] } | ServiceError> => {
  if (!canAccessLevel(plan, input.level)) return { status: 403, error: "level_requires_paid" };

  const pool = bank.filter((q) => q.chapter === input.chapter && q.level === input.level);
  if (pool.length === 0) return { status: 404, error: "no_questions" };

  const usage = await db.first<{ questions_served: number }>(
    "SELECT questions_served FROM daily_usage WHERE user_id = ? AND day = ?",
    [userId, today],
  );
  const left = questionsLeftToday(plan, usage?.questions_served ?? 0);
  if (left <= 0) return { status: 403, error: "daily_limit_reached" };

  const requested = Math.min(input.count, MAX_QUESTIONS_PER_SESSION, left);
  const picked = sampleRandom(pool, requested, rng);
  const attemptId = newId();

  await db.run(
    "INSERT INTO attempts (id, user_id, kind, chapter, level, started_at) VALUES (?, ?, 'practice', ?, ?, ?)",
    [attemptId, userId, input.chapter, input.level, now.toISOString()],
  );
  await recordServed(db, attemptId, picked);
  await db.run(
    `INSERT INTO daily_usage (user_id, day, questions_served) VALUES (?, ?, ?)
     ON CONFLICT (user_id, day) DO UPDATE SET questions_served = questions_served + excluded.questions_served`,
    [userId, today, picked.length],
  );

  return { attemptId, questions: picked.map((question) => toPublic(question)) };
};

export type AnswerOutcome =
  | { result: AnswerResult; answer: string; solution: string }
  | { recorded: true };

// Records one answer. Only questions served in this attempt can be answered, and only by the owner.
// Practice answers lock after the first try and reveal the solution. Mock answers stay hidden and
// can change until the mock is submitted.
export const answerQuestion = async (
  db: Db,
  bank: readonly Question[],
  userId: string,
  input: { attemptId: string; questionId: string; selected: string | null },
): Promise<AnswerOutcome | ServiceError> => {
  const attempt = await db.first<{ user_id: string; kind: string; submitted_at: string | null }>(
    "SELECT user_id, kind, submitted_at FROM attempts WHERE id = ?",
    [input.attemptId],
  );
  if (!attempt || attempt.user_id !== userId) return { status: 404, error: "attempt_not_found" };
  if (attempt.submitted_at) return { status: 409, error: "attempt_finished" };

  const served = await db.first<{ result: string | null }>(
    "SELECT result FROM attempt_answers WHERE attempt_id = ? AND question_id = ?",
    [input.attemptId, input.questionId],
  );
  if (!served) return { status: 404, error: "question_not_in_attempt" };

  const question = bank.find((q) => q.id === input.questionId);
  if (!question) return { status: 404, error: "question_not_found" };

  const result = gradeAnswer(question, input.selected);

  if (attempt.kind === "mock") {
    await db.run("UPDATE attempt_answers SET selected = ? WHERE attempt_id = ? AND question_id = ?", [
      input.selected,
      input.attemptId,
      input.questionId,
    ]);
    return { recorded: true };
  }

  if (served.result !== null) return { status: 409, error: "already_answered" };
  await db.run("UPDATE attempt_answers SET selected = ?, result = ? WHERE attempt_id = ? AND question_id = ?", [
    input.selected,
    result,
    input.attemptId,
    input.questionId,
  ]);
  return { result, answer: question.answer, solution: question.solution };
};

export type ChapterProgress = { chapter: string; levels: Record<number, { correct: number; total: number }> };

// Accuracy per chapter and level, from practice answers only.
export const progressFor = async (db: Db, userId: string): Promise<ChapterProgress[]> => {
  const rows = await db.all<{ chapter: string; level: number; correct: number; total: number }>(
    `SELECT a.chapter AS chapter, a.level AS level,
            SUM(CASE WHEN aa.result = 'correct' THEN 1 ELSE 0 END) AS correct,
            COUNT(*) AS total
     FROM attempt_answers aa JOIN attempts a ON a.id = aa.attempt_id
     WHERE a.user_id = ? AND a.kind = 'practice' AND aa.result IS NOT NULL
     GROUP BY a.chapter, a.level`,
    [userId],
  );
  const byChapter = new Map<string, ChapterProgress>();
  for (const row of rows) {
    const entry = byChapter.get(row.chapter) ?? { chapter: row.chapter, levels: {} };
    entry.levels[row.level] = { correct: Number(row.correct), total: Number(row.total) };
    byChapter.set(row.chapter, entry);
  }
  return [...byChapter.values()];
};
