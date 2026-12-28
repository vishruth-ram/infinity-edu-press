import { beforeEach, describe, expect, it } from "vitest";
import { attemptQuestions } from "../bank";
import type { Db } from "../db";
import { createTestDb } from "../testing/sqlite-db";
import { ladderState, startLadder } from "./ladder";
import { submitMock } from "./mock";

describe("ladder tests", () => {
  let db: Db;
  const now = new Date("2026-12-23T06:00:00Z");
  let ids = 0;
  const start = (plan: "free" | "paid", rung: number, kind: "practice" | "pyq" = "practice") =>
    startLadder(db, "u", plan, { exam: "main", rung, kind }, now, () => `t${(ids += 1)}`);
  // Answers `right` of the test's questions correctly, then submits it.
  const finish = async (attemptId: string, right: number) => {
    const questions = await attemptQuestions(db, attemptId);
    for (const q of questions.slice(0, right)) {
      await db.run("UPDATE attempt_answers SET selected = 'A' WHERE attempt_id = ? AND question_id = ?", [attemptId, q.id]);
    }
    await submitMock(db, questions, "u", attemptId, now);
  };

  beforeEach(async () => {
    ({ db } = createTestDb());
    ids = 0;
    await db.run("INSERT INTO users (id, email) VALUES ('u', 'u@example.com')");
    for (let level = 1; level <= 4; level += 1) {
      for (let i = 0; i < 15; i += 1) {
        await db.run(
          `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, pick, source_group)
           VALUES (?, 'C', 'main', ?, 'single', 't', '["a","b","c","d"]', 'A', 's', ?, 'Leader')`,
          [`q${level}-${i}`, level, i / 15],
        );
      }
    }
  });

  it("gives ten questions from the rung's level, hidden like a mock", async () => {
    const test = await start("paid", 1);
    if ("error" in test) throw new Error(test.error);
    expect(test.questions).toHaveLength(10);
    expect(test.durationMinutes).toBe(20);
    expect((await attemptQuestions(db, test.attemptId)).every((q) => q.level === 1)).toBe(true);
    expect(test.questions[0]).not.toHaveProperty("answer");
  });

  it("opens the next rung only after seven of ten are right", async () => {
    expect(await start("paid", 2)).toEqual({ status: 403, error: "level_locked" });

    await finish((await start("paid", 1) as { attemptId: string }).attemptId, 6);
    expect((await ladderState(db, "u")).main).toEqual({ unlocked: 1, passed: [] });

    await finish((await start("paid", 1) as { attemptId: string }).attemptId, 7);
    expect((await ladderState(db, "u")).main).toEqual({ unlocked: 2, passed: [1] });
    expect((await ladderState(db, "u")).advanced).toEqual({ unlocked: 1, passed: [] });
    expect(await start("paid", 2)).toHaveProperty("attemptId");
  });

  it("keeps rungs 3 and 4 for paid students and counts free questions", async () => {
    await finish((await start("paid", 1) as { attemptId: string }).attemptId, 10);
    await finish((await start("paid", 2) as { attemptId: string }).attemptId, 10);
    await db.run("DELETE FROM daily_usage"); // a new day
    expect(await start("free", 3)).toEqual({ status: 403, error: "level_requires_paid" });
    expect(await start("free", 1)).toHaveProperty("attemptId");
    expect(await start("free", 1)).toHaveProperty("attemptId");
    expect(await start("free", 1)).toEqual({ status: 403, error: "daily_limit_reached" });
  });

  it("says so when there are no questions of that type", async () => {
    expect(await start("paid", 1, "pyq")).toEqual({ status: 404, error: "no_questions" });
  });
});
