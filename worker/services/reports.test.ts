import { beforeEach, describe, expect, it } from "vitest";
import type { Question } from "../../shared/types";
import { createTestDb } from "../testing/sqlite-db";
import type { Db } from "../db";
import { answerQuestion, isServiceError, startPractice } from "./practice";
import { startMock, submitMock } from "./mock";
import { chapterReport, listTests, profileFor, testDetail } from "./reports";

const NOW = new Date("2026-12-14T06:00:00Z");
const bank: Question[] = Array.from({ length: 40 }, (_, i) => ({
  id: `R-${i}`, volume: "T", chapter: i % 2 ? "Algebra" : "Calculus", level: 1,
  type: "single" as const,
  text: `q${i}`, options: ["a", "b"], answer: "a", solution: "because", flags: [],
}));

describe("reports", () => {
  let db: Db;
  beforeEach(async () => {
    ({ db } = createTestDb());
    await db.run("INSERT INTO users (id, email) VALUES ('u1', 'u1@example.com'), ('u2', 'u2@example.com')");
  });

  it("shows the profile with questions left today", async () => {
    await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 5 }, "2026-12-14", () => 0.1, undefined, NOW);
    expect(await profileFor(db, "u1", "free", "2026-12-14", "Asha")).toEqual({ name: "Asha", plan: "free", questionsLeftToday: 15 });
  });

  it("lists only my own tests, newest first", async () => {
    await startPractice(db, bank, "u2", "free", { chapter: "Algebra", level: 1, count: 2 }, "2026-12-14", () => 0.1, undefined, NOW);
    await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 2 }, "2026-12-14", () => 0.1, undefined, NOW);
    const mine = await listTests(db, "u1", { limit: 10 });
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ kind: "practice", questionsServed: 2, questionsAnswered: 0, correct: 0 });
  });

  it("reveals practice answers only for questions already answered", async () => {
    const started = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 2 }, "2026-12-14", () => 0.1, undefined, NOW);
    if (isServiceError(started)) throw new Error(started.error);
    await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: started.questions[0].id, selected: "a" });
    const detail = await testDetail(db, bank, "u1", started.attemptId);
    expect(detail!.status).toBe("in_progress");
    const [done, waiting] = detail!.questions;
    expect(done).toMatchObject({ result: "correct", correctAnswer: "a" });
    expect(waiting).toEqual(expect.objectContaining({ result: "not_answered_yet" }));
    expect(waiting).not.toHaveProperty("correctAnswer");
    expect(waiting).not.toHaveProperty("solution");
  });

  it("hides a running mock completely, then shows it once submitted", async () => {
    const started = await startMock(db, bank, "u1", "paid", "main", NOW);
    if (isServiceError(started)) throw new Error(started.error);
    await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: started.questions[0].id, selected: "a" });

    const running = await testDetail(db, bank, "u1", started.attemptId);
    expect(running).toMatchObject({ status: "in_progress", correct: null, questions: [] });

    await submitMock(db, bank, "u1", started.attemptId, NOW);
    const finished = await testDetail(db, bank, "u1", started.attemptId);
    expect(finished).toMatchObject({ status: "finished", score: 4, correct: 1, exam: "main" });
    expect(finished!.questions).toHaveLength(started.questions.length);
    expect(finished!.questions[0]).toHaveProperty("correctAnswer");
  });

  it("does not show someone else's test", async () => {
    const started = await startPractice(db, bank, "u2", "free", { chapter: "Algebra", level: 1, count: 1 }, "2026-12-14", () => 0.1, undefined, NOW);
    if (isServiceError(started)) throw new Error(started.error);
    expect(await testDetail(db, bank, "u1", started.attemptId)).toBeNull();
  });

  it("reports the unlocked level per chapter", async () => {
    expect(await chapterReport(db, [{ chapter: "Algebra", levels: [1, 2] }], "u1")).toEqual([{ chapter: "Algebra", unlockedLevel: 1, levels: {} }]);
  });
});

describe("testDetail options", () => {
  it("includes the choices, so an answer letter can be understood", async () => {
    const { db } = createTestDb();
    await db.run("INSERT INTO users (id, email) VALUES ('u9', 'u9@example.com')");
    await db.run("INSERT INTO attempts (id, user_id, kind, chapter, level, started_at) VALUES ('t9', 'u9', 'practice', 'Algebra', 1, 'now')");
    await db.run("INSERT INTO attempt_answers (attempt_id, question_id, selected, result) VALUES ('t9', 'q', 'B', 'wrong')");
    const question = { id: "q", volume: "v", chapter: "Algebra", level: 1, type: "single" as const, text: "t", options: ["one", "two"], answer: "A", solution: "s", flags: [] };

    const detail = await testDetail(db, [question], "u9", "t9");
    expect(detail?.questions[0]).toMatchObject({ options: ["one", "two"], yourAnswer: "B", correctAnswer: "A" });
  });
});
