import type { Question, Plan } from "../../shared/types";
import { questionsLeftToday } from "../lib/entitlements";
import { unlockedLevels } from "../lib/levels";
import { examMarks, isExam, type MarkResult } from "../lib/exams";
import type { Db } from "../db";
import type { ChapterLevels } from "../bank";
import { progressFor } from "./practice";

// Read-only views of a student's own data. The MCP tools use these, so the rules
// about what may be shown live in one place.

export type TestSummary = {
  id: string;
  kind: "practice" | "mock";
  chapter: string | null;
  level: number | null;
  exam: string | null; // which mock paper
  startedAt: string;
  submittedAt: string | null;
  status: "in_progress" | "finished";
  questionsServed: number;
  questionsAnswered: number;
  correct: number | null; // hidden while a mock is running
  score: number | null;
};

type AttemptRow = {
  id: string;
  kind: "practice" | "mock";
  chapter: string | null;
  level: number | null;
  exam: string | null;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  served: number;
  answered: number;
  correct: number;
};

export const profileFor = async (db: Db, userId: string, plan: Plan, today: string, name: string | null) => {
  const usage = await db.first<{ questions_served: number }>(
    "SELECT questions_served FROM daily_usage WHERE user_id = ? AND day = ?",
    [userId, today],
  );
  const left = questionsLeftToday(plan, usage?.questions_served ?? 0);
  return { name, plan, questionsLeftToday: Number.isFinite(left) ? left : null };
};

export const listTests = async (
  db: Db,
  userId: string,
  options: { kind?: "practice" | "mock"; limit: number },
): Promise<TestSummary[]> => {
  const rows = await db.all<AttemptRow>(
    `SELECT a.id, a.kind, a.chapter, a.level, a.exam, a.started_at, a.submitted_at, a.score,
            COUNT(aa.question_id) AS served,
            SUM(CASE WHEN aa.selected IS NOT NULL THEN 1 ELSE 0 END) AS answered,
            SUM(CASE WHEN aa.result = 'correct' THEN 1 ELSE 0 END) AS correct
     FROM attempts a LEFT JOIN attempt_answers aa ON aa.attempt_id = a.id
     WHERE a.user_id = ? AND (? IS NULL OR a.kind = ?)
     GROUP BY a.id ORDER BY a.started_at DESC LIMIT ?`,
    [userId, options.kind ?? null, options.kind ?? null, options.limit],
  );
  return rows.map((row) => {
    const mockRunning = row.kind === "mock" && row.submitted_at === null;
    const allAnswered = Number(row.answered) >= Number(row.served);
    return {
      id: row.id,
      kind: row.kind,
      chapter: row.chapter,
      level: row.level,
      exam: row.exam,
      startedAt: row.started_at,
      submittedAt: row.submitted_at,
      status: row.kind === "mock" ? (mockRunning ? "in_progress" : "finished") : allAnswered ? "finished" : "in_progress",
      questionsServed: Number(row.served),
      questionsAnswered: Number(row.answered),
      // A running mock shows no results at all, so answers cannot leak.
      correct: mockRunning ? null : Number(row.correct),
      score: row.score,
    };
  });
};

export type TestQuestion = {
  questionId: string;
  chapter: string;
  text: string;
  options: string[] | null; // answers are letters, A for the first choice
  yourAnswer: string | null;
  result: MarkResult | "not_answered_yet";
  marks?: number;
  correctAnswer?: string;
  solution?: string;
};

export type TestDetail = TestSummary & { questions: TestQuestion[] };

// Practice answers are shown to the student right away, so they can be shown here too.
// A mock keeps everything hidden until it is submitted.
export const testDetail = async (
  db: Db,
  bank: readonly Question[],
  userId: string,
  attemptId: string,
): Promise<TestDetail | null> => {
  const summary = (await listTests(db, userId, { limit: 1000 })).find((t) => t.id === attemptId);
  if (!summary) return null;
  const rows = await db.all<{ question_id: string; selected: string | null; result: string | null }>(
    "SELECT question_id, selected, result FROM attempt_answers WHERE attempt_id = ?",
    [attemptId],
  );
  const revealed = summary.kind === "practice" || summary.status === "finished";
  if (!revealed) return { ...summary, questions: [] };

  const questions = rows.map((row): TestQuestion => {
    const question = bank.find((q) => q.id === row.question_id);
    const base = { questionId: row.question_id, chapter: question?.chapter ?? "Unknown", text: question?.text ?? "", options: question?.options ?? null, yourAnswer: row.selected };
    if (summary.kind === "practice" && row.result === null) return { ...base, result: "not_answered_yet" };
    const exam = isExam(summary.exam) ? summary.exam : null;
    const { result, marks } = question ? examMarks(exam, question, row.selected) : { result: "unanswered" as const, marks: 0 };
    return { ...base, result, marks, correctAnswer: question?.answer, solution: question?.solution };
  });
  const score = summary.score ?? questions.reduce((total, q) => total + (q.marks ?? 0), 0);
  return { ...summary, score, questions };
};

export const chapterReport = async (db: Db, chapters: readonly ChapterLevels[], userId: string) => {
  const progress = await progressFor(db, userId);
  return chapters.map(({ chapter, levels: available }) => {
    const levels = progress.find((p) => p.chapter === chapter)?.levels ?? {};
    return { chapter, unlockedLevel: unlockedLevels(levels, available), levels };
  });
};
