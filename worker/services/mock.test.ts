import { beforeEach, describe, expect, it } from "vitest";
import type { Question } from "../../shared/types";
import { createTestDb } from "../testing/sqlite-db";
import { answerQuestion, isServiceError, toPublic } from "./practice";
import { startMock, submitMock } from "./mock";
import type { Exam } from "../lib/exams";
import type { Db } from "../db";

const NOW = new Date("2026-12-14T06:00:00Z");
let counter = 0;
const newId = () => `mock-${++counter}`;

const make = (id: string, type: Question["type"], answer: string): Question => ({
  id,
  volume: "Test",
  chapter: "Algebra (JEE Main)",
  level: 1,
  type,
  text: id,
  options: type === "numerical" ? null : ["a", "b", "c", "d"],
  answer,
  solution: "s",
  flags: [],
});
const paper = [make("s1", "single", "A"), make("s2", "single", "A"), make("m1", "multiple", "A,B")];

describe("mocks", () => {
  let db: Db;
  beforeEach(async () => {
    ({ db } = createTestDb());
    await db.run("INSERT INTO users (id, email) VALUES ('u1', 'u1@example.com')");
  });

  const start = async (exam: Exam, plan: "free" | "paid" = "paid") => {
    const started = await startMock(db, paper, "u1", plan, exam, NOW, newId);
    if (isServiceError(started)) throw new Error(started.error);
    return started;
  };
  const answer = (attemptId: string, questionId: string, selected: string) =>
    answerQuestion(db, paper, "u1", { attemptId, questionId, selected });

  it("serves the paper in order, without answers, for that exam's time", async () => {
    const started = await start("main");
    expect(started.exam).toBe("main");
    expect(started.durationMinutes).toBe(60);
    expect(started.questions.map((q) => q.id)).toEqual(["s1", "s2", "m1"]);
    for (const q of started.questions) expect(q).not.toHaveProperty("answer");
  });

  it("gives free users one mock a month, whichever exam", async () => {
    await start("main", "free");
    expect(await startMock(db, paper, "u1", "free", "adv1", NOW, newId)).toEqual({ status: 403, error: "mock_limit_reached" });
  });

  it("does not use up the free mock when there are no questions", async () => {
    expect(await startMock(db, [], "u1", "free", "main", NOW, newId)).toEqual({ status: 404, error: "no_questions" });
    await start("main", "free");
  });

  it("scores by the exam's marking and records each result", async () => {
    const { attemptId } = await start("adv2");
    await answer(attemptId, "s1", "A"); // +3
    await answer(attemptId, "s2", "B"); // -1
    await answer(attemptId, "m1", "A"); // +1, partial

    const submitted = await submitMock(db, paper, "u1", attemptId, NOW);
    if (isServiceError(submitted)) throw new Error(submitted.error);
    expect([submitted.score, submitted.maxScore]).toEqual([3, 10]);
    expect(submitted.review.map((r) => r.result)).toEqual(["correct", "wrong", "partial"]);
    const stored = await db.all<{ result: string }>("SELECT result FROM attempt_answers ORDER BY question_id");
    expect(stored.map((r) => r.result)).toEqual(["wrong", "correct", "wrong"]); // m1, s1, s2
  });

  it("keeps the old marking for a mock taken before exams existed", async () => {
    const { attemptId } = await start("adv2");
    await db.run("UPDATE attempts SET exam = NULL");
    await answer(attemptId, "s1", "A");
    const submitted = await submitMock(db, paper, "u1", attemptId, NOW);
    expect(submitted).toMatchObject({ score: 4, maxScore: 12 });
  });

  it("hides answers during a mock and locks it after submit", async () => {
    const { attemptId } = await start("main");
    expect(await answer(attemptId, "s1", "B")).toEqual({ recorded: true });
    expect(await answer(attemptId, "s1", "A")).toEqual({ recorded: true });
    await submitMock(db, paper, "u1", attemptId, NOW);
    expect(await answer(attemptId, "s1", "B")).toEqual({ status: 409, error: "attempt_finished" });
    expect(await submitMock(db, paper, "u1", attemptId, NOW)).toEqual({ status: 409, error: "attempt_finished" });
  });
});

describe("toPublic", () => {
  it("sends every choice once in the shown order, and never the answer or solution", () => {
    const sent = toPublic(make("q", "single", "A"));
    expect([...sent.order!].sort()).toEqual([0, 1, 2, 3]);
    expect(sent).not.toHaveProperty("answer");
    expect(sent).not.toHaveProperty("solution");
    expect(toPublic(make("n", "numerical", "1"))).not.toHaveProperty("order");
  });
});
