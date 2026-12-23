import type { PublicQuestion, Plan } from "../../shared/types";
import { draw } from "../bank";
import type { Db } from "../db";
import { canAccessLevel, istDay, questionsLeftToday } from "../lib/entitlements";
import { LEVELS_PER_CHAPTER, LEVEL_PASS_RATIO } from "../lib/levels";
import { recordServed, toPublic, type ServiceError } from "./practice";

// A ladder of short timed tests across all chapters, easy to hard. Each rung is one level of
// the bank, and passing it opens the next. A ladder test is stored like a mock, so its
// answers stay hidden until it is submitted.

export const LADDER = { questions: 10, minutes: 20, rungs: LEVELS_PER_CHAPTER, passPercent: LEVEL_PASS_RATIO * 100 };

export type Track = "main" | "advanced";
export type TrackState = { unlocked: number; passed: number[] };

export const ladderState = async (db: Db, userId: string): Promise<Record<Track, TrackState>> => {
  const tests = await db.all<{ exam: string; correct: number; total: number }>(
    `SELECT a.exam AS exam, SUM(CASE WHEN aa.result = 'correct' THEN 1 ELSE 0 END) AS correct, COUNT(*) AS total
     FROM attempts a JOIN attempt_answers aa ON aa.attempt_id = a.id
     WHERE a.user_id = ? AND a.kind = 'mock' AND a.exam LIKE 'ladder-%' AND a.submitted_at IS NOT NULL
     GROUP BY a.id`,
    [userId],
  );
  const passed = new Set(tests.filter((t) => t.total > 0 && t.correct / t.total >= LEVEL_PASS_RATIO).map((t) => t.exam));
  const stateOf = (track: Track): TrackState => {
    const rungs = Array.from({ length: LADDER.rungs }, (_, i) => i + 1).filter((r) => passed.has(`ladder-${track}-${r}`));
    let unlocked = 1;
    while (unlocked < LADDER.rungs && rungs.includes(unlocked)) unlocked += 1;
    return { unlocked, passed: rungs };
  };
  return { main: stateOf("main"), advanced: stateOf("advanced") };
};

export type LadderInput = { exam: Track; rung: number; sources: readonly string[] };

export const startLadder = async (
  db: Db,
  userId: string,
  plan: Plan,
  { exam, rung, sources }: LadderInput,
  now: Date,
  newId: () => string = () => crypto.randomUUID(),
): Promise<{ attemptId: string; questions: PublicQuestion[]; durationMinutes: number } | ServiceError> => {
  if (rung > (await ladderState(db, userId))[exam].unlocked) return { status: 403, error: "level_locked" };
  if (!canAccessLevel(plan, rung)) return { status: 403, error: "level_requires_paid" };

  const today = istDay(now);
  const usage = await db.first<{ questions_served: number }>(
    "SELECT questions_served FROM daily_usage WHERE user_id = ? AND day = ?",
    [userId, today],
  );
  // A test is all or nothing: half a test could not be passed.
  if (questionsLeftToday(plan, usage?.questions_served ?? 0) < LADDER.questions) return { status: 403, error: "daily_limit_reached" };

  const chosen = sources.length ? ` AND q.source_group IN (${sources.map(() => "?").join(", ")})` : "";
  const questions = await draw(db, `q.exam = ? AND q.level = ?${chosen}`, [exam, rung, ...sources], LADDER.questions);
  if (questions.length === 0) return { status: 404, error: "no_questions" };

  const attemptId = newId();
  await db.run("INSERT INTO attempts (id, user_id, kind, exam, level, started_at) VALUES (?, ?, 'mock', ?, ?, ?)", [
    attemptId, userId, `ladder-${exam}-${rung}`, rung, now.toISOString(),
  ]);
  await recordServed(db, attemptId, questions);
  await db.run(
    `INSERT INTO daily_usage (user_id, day, questions_served) VALUES (?, ?, ?)
     ON CONFLICT (user_id, day) DO UPDATE SET questions_served = questions_served + excluded.questions_served`,
    [userId, today, questions.length],
  );
  return { attemptId, questions: questions.map((q) => toPublic(q)), durationMinutes: LADDER.minutes };
};
