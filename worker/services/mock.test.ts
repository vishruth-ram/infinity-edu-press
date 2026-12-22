import { beforeEach, describe, expect, it } from "vitest";
import type { Question } from "../../shared/types";
import { createTestDb } from "../testing/sqlite-db";
import { isServiceError } from "./practice";
import { startMock, submitMock } from "./mock";
import { answerQuestion } from "./practice";
import type { Db } from "../db";

const NOW = new Date("2026-12-14T06:00:00Z");
let counter = 0;
const newId = () => `mock-${++counter}`;

const bank: Question[] = Array.from({ length: 40 }, (_, i) => ({
  id: `M-${i}`,
  volume: "Test",
  chapter: i % 2 ? "Algebra" : "Calculus",
  level: 1,
  type: "single",
  text: `q${i}`,
  options: ["a", "b"],
  answer: "a",
  solution: "s",
  flags: [],
}));

describe("mocks", () => {
  let db: Db;
  beforeEach(async () => {
    ({ db } = createTestDb());
    await db.run("INSERT INTO users (id, email) VALUES ('u1', 'u1@example.com')");
  });

  it("gives free users one mock a month", async () => {
    expect(isServiceError(await startMock(db, bank, "u1", "free", NOW, () => 0.3, newId))).toBe(false);
    expect(await startMock(db, bank, "u1", "free", NOW, () => 0.3, newId)).toEqual({
      status: 403,
      error: "mock_limit_reached",
    });
  });

  it("scores unanswered questions as zero", async () => {
    const started = await startMock(db, bank, "u1", "paid", NOW, () => 0.3, newId);
    if (isServiceError(started)) throw new Error(started.error);
    const [first, second, third] = started.questions;
    await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: first.id, selected: "a" });
    await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: second.id, selected: "b" });
    // third is left unanswered

    const submitted = await submitMock(db, bank, "u1", started.attemptId, NOW);
    if (isServiceError(submitted)) throw new Error(submitted.error);
    expect(submitted.score).toBe(4 - 1);
    expect(submitted.review).toHaveLength(started.questions.length);
    expect(submitted.review.find((r) => r.questionId === third.id)?.result).toBe("unanswered");
  });

  it("gives the mock a duration of 3 minutes per question", async () => {
    const started = await startMock(db, bank, "u1", "paid", NOW, () => 0.3, newId);
    if (isServiceError(started)) throw new Error(started.error);
    expect(started.durationMinutes).toBe(started.questions.length * 3);
  });

  it("hides answers during a mock and locks it after submit", async () => {
    const started = await startMock(db, bank, "u1", "paid", NOW, () => 0.3, newId);
    if (isServiceError(started)) throw new Error(started.error);
    const input = { attemptId: started.attemptId, questionId: started.questions[0].id };

    const during = await answerQuestion(db, bank, "u1", { ...input, selected: "b" });
    expect(during).toEqual({ recorded: true });
    const changed = await answerQuestion(db, bank, "u1", { ...input, selected: "a" });
    expect(changed).toEqual({ recorded: true });

    await submitMock(db, bank, "u1", started.attemptId, NOW);
    expect(await answerQuestion(db, bank, "u1", { ...input, selected: "b" })).toEqual({
      status: 409,
      error: "attempt_finished",
    });
    expect(await submitMock(db, bank, "u1", started.attemptId, NOW)).toEqual({
      status: 409,
      error: "attempt_finished",
    });
  });
});

describe("an empty bank", () => {
  it("does not use up the month's free mock", async () => {
    const { db } = createTestDb();
    await db.run("INSERT INTO users (id, email) VALUES ('u1', 'u1@example.com')");
    expect(await startMock(db, [], "u1", "free", NOW, () => 0.3, newId)).toEqual({ status: 404, error: "no_questions" });
    expect(isServiceError(await startMock(db, bank, "u1", "free", NOW, () => 0.3, newId))).toBe(false);
  });
});
