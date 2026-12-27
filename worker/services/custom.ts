import type { Plan, PublicQuestion, Question } from "../../shared/types";
import { MIXED } from "../../shared/subtopics";
import { attemptQuestions, chapterLevels } from "../bank";
import type { Db } from "../db";
import { canAccessLevel, FREE_MAX_LEVEL, istDay, questionsLeftToday } from "../lib/entitlements";
import { recordServed, toPublic, type ServiceError } from "./practice";

// Tests built from the sub-topics a student ticks, and the review shown after any test.
// A custom test is stored like a mock, so answers stay hidden until it is submitted, and
// it does not unlock levels.

export const CUSTOM = { maxQuestions: 30, maxPicks: 200, minutesEach: 2 };

// topic null means the whole chapter.
export type TopicPick = { chapter: string; topic: string | null };
export type CustomInput = { picks: TopicPick[]; count: number; level: number | null; sources: readonly string[] };

export type TopicNode = { topic: string; levels: Record<number, number>; answered: number; correct: number };
export type ChapterNode = { chapter: string; levels: number[]; topics: TopicNode[] };

export const topicTree = async (db: Db, userId: string): Promise<ChapterNode[]> => {
  const counts = await db.all<{ chapter: string; topic: string; level: number; questions: number }>(
    "SELECT chapter, topic, level, questions FROM bank_topics ORDER BY chapter, topic, level",
  );
  const stats = await db.all<{ chapter: string; topic: string; answered: number; correct: number }>(
    `SELECT q.chapter AS chapter, q.topic AS topic, COUNT(*) AS answered,
            SUM(CASE WHEN aa.result = 'correct' THEN 1 ELSE 0 END) AS correct
     FROM attempt_answers aa
     JOIN attempts a ON a.id = aa.attempt_id
     JOIN bank_questions q ON q.id = aa.question_id
     WHERE a.user_id = ? AND aa.selected IS NOT NULL AND aa.result IS NOT NULL
       AND (a.kind = 'practice' OR a.submitted_at IS NOT NULL)
     GROUP BY q.chapter, q.topic`,
    [userId],
  );
  return (await chapterLevels(db)).map(({ chapter, levels }) => {
    const topics = new Map<string, TopicNode>();
    for (const row of counts.filter((c) => c.chapter === chapter)) {
      const own = stats.find((s) => s.chapter === chapter && s.topic === row.topic);
      const node = topics.get(row.topic) ?? { topic: row.topic, levels: {}, answered: Number(own?.answered ?? 0), correct: Number(own?.correct ?? 0) };
      node.levels[row.level] = Number(row.questions);
      topics.set(row.topic, node);
    }
    // "Mixed" reads best last.
    const list = [...topics.values()].sort((a, b) => Number(a.topic === MIXED) - Number(b.topic === MIXED));
    return { chapter, levels, topics: list };
  });
};

export const customTest = async (
  db: Db,
  userId: string,
  plan: Plan,
  { picks, count, level, sources }: CustomInput,
  now: Date,
  newId: () => string = () => crypto.randomUUID(),
): Promise<{ attemptId: string; questions: PublicQuestion[]; durationMinutes: number } | ServiceError> => {
  if (level !== null && !canAccessLevel(plan, level)) return { status: 403, error: "level_requires_paid" };

  const today = istDay(now);
  const usage = await db.first<{ questions_served: number }>(
    "SELECT questions_served FROM daily_usage WHERE user_id = ? AND day = ?",
    [userId, today],
  );
  const left = questionsLeftToday(plan, usage?.questions_served ?? 0);
  if (left <= 0) return { status: 403, error: "daily_limit_reached" };
  const wanted = Math.min(CUSTOM.maxQuestions, Math.max(1, Math.floor(count)), left);

  // Lists are passed as JSON, because D1 allows only 100 bound values in a statement.
  const chapters = [...new Set(picks.map((p) => p.chapter))];
  const whole = picks.filter((p) => p.topic === null).map((p) => p.chapter);
  const parts = picks.filter((p) => p.topic !== null).map((p) => `${p.chapter}\u001f${p.topic}`);
  const levels = level !== null ? [level] : plan === "paid" ? null : Array.from({ length: FREE_MAX_LEVEL }, (_, i) => i + 1);
  const rows = await db.all<{ id: string }>(
    `SELECT q.id FROM bank_questions q
     WHERE q.active = 1 AND q.chapter IN (SELECT value FROM json_each(?))
       AND (q.chapter IN (SELECT value FROM json_each(?)) OR q.chapter || char(31) || q.topic IN (SELECT value FROM json_each(?)))
       ${levels ? "AND q.level IN (SELECT value FROM json_each(?))" : ""}
       ${sources.length ? "AND q.source_group IN (SELECT value FROM json_each(?))" : ""}
     ORDER BY RANDOM() LIMIT ?`,
    [
      JSON.stringify(chapters),
      JSON.stringify(whole),
      JSON.stringify(parts),
      ...(levels ? [JSON.stringify(levels)] : []),
      ...(sources.length ? [JSON.stringify(sources)] : []),
      wanted,
    ],
  );
  if (rows.length === 0) return { status: 404, error: "no_questions" };

  const attemptId = newId();
  await db.run("INSERT INTO attempts (id, user_id, kind, exam, started_at) VALUES (?, ?, 'mock', 'custom', ?)", [
    attemptId,
    userId,
    now.toISOString(),
  ]);
  await recordServed(db, attemptId, rows);
  await db.run(
    `INSERT INTO daily_usage (user_id, day, questions_served) VALUES (?, ?, ?)
     ON CONFLICT (user_id, day) DO UPDATE SET questions_served = questions_served + excluded.questions_served`,
    [userId, today, rows.length],
  );
  const questions = (await attemptQuestions(db, attemptId)).map((q) => toPublic(q));
  return { attemptId, questions, durationMinutes: questions.length * CUSTOM.minutesEach };
};

export type ReviewQuestion = Question & { topic: string; selected: string | null; result: "correct" | "wrong" | "unanswered" };
export type TopicScore = { chapter: string; topic: string; correct: number; total: number };
export type Review = {
  attemptId: string;
  questions: ReviewQuestion[];
  topics: TopicScore[];
  correct: number;
  score: number | null;
};

// Solutions are shown only for what the student has finished: a submitted test, or the
// practice questions already answered.
export const reviewAttempt = async (db: Db, userId: string, attemptId: string): Promise<Review | ServiceError> => {
  const attempt = await db.first<{ user_id: string; kind: string; submitted_at: string | null; score: number | null }>(
    "SELECT user_id, kind, submitted_at, score FROM attempts WHERE id = ?",
    [attemptId],
  );
  if (!attempt || attempt.user_id !== userId) return { status: 404, error: "attempt_not_found" };
  if (attempt.kind === "mock" && !attempt.submitted_at) return { status: 409, error: "attempt_unfinished" };

  const answers = await db.all<{ question_id: string; selected: string | null; result: ReviewQuestion["result"]; topic: string | null }>(
    `SELECT aa.question_id, aa.selected, aa.result, q.topic FROM attempt_answers aa
     JOIN bank_questions q ON q.id = aa.question_id
     WHERE aa.attempt_id = ? AND aa.result IS NOT NULL ORDER BY aa.rowid`,
    [attemptId],
  );
  const bank = new Map((await attemptQuestions(db, attemptId)).map((q) => [q.id, q]));
  const questions = answers.map((row): ReviewQuestion => ({
    ...bank.get(row.question_id)!,
    topic: row.topic ?? MIXED,
    selected: row.selected,
    result: row.result,
  }));

  const topics = new Map<string, TopicScore>();
  for (const q of questions) {
    const key = `${q.chapter}\u001f${q.topic}`;
    const entry = topics.get(key) ?? { chapter: q.chapter, topic: q.topic, correct: 0, total: 0 };
    entry.total += 1;
    if (q.result === "correct") entry.correct += 1;
    topics.set(key, entry);
  }
  return {
    attemptId,
    questions,
    // Weakest first, since that is what to work on.
    topics: [...topics.values()].sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total),
    correct: questions.filter((q) => q.result === "correct").length,
    score: attempt.score,
  };
};
