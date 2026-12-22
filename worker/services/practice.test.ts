import { beforeEach, describe, expect, it } from "vitest";
import type { Question } from "../../shared/types";
import { createTestDb } from "../testing/sqlite-db";
import { answerQuestion, isServiceError, progressFor, startPractice } from "./practice";
import type { Db } from "../db";

const makeBank = (perLevel: number): Question[] =>
  [1, 2, 3].flatMap((level) =>
    Array.from({ length: perLevel }, (_, i) => ({
      id: `Q-${level}-${i}`,
      volume: "Test",
      chapter: "Algebra",
      level,
      type: "single",
      text: `question ${level}-${i}`,
      options: ["a", "b"],
      answer: "a",
      solution: "because",
      flags: [],
    })),
  );

const seedUser = async (db: Db, id = "u1") =>
  db.run("INSERT INTO users (id, email) VALUES (?, ?)", [id, `${id}@example.com`]);

const noRandom = () => 0.5;
let ids = 0;
const newId = () => `attempt-${++ids}`;
const TODAY = "2026-12-14";

describe("startPractice", () => {
  let db: Db;
  let bank: Question[];

  beforeEach(async () => {
    ({ db } = createTestDb());
    bank = makeBank(30);
    await seedUser(db);
  });

  it("returns questions without answers or solutions", async () => {
    const result = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 5 }, TODAY, noRandom, newId);
    if (isServiceError(result)) throw new Error(result.error);
    expect(result.questions).toHaveLength(5);
    for (const question of result.questions) {
      expect(question).not.toHaveProperty("answer");
      expect(question).not.toHaveProperty("solution");
    }
  });

  it("stops free users at 20 questions a day", async () => {
    const first = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 15 }, TODAY, noRandom, newId);
    expect(isServiceError(first)).toBe(false);
    const second = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 15 }, TODAY, noRandom, newId);
    if (isServiceError(second)) throw new Error("expected a partial session");
    expect(second.questions).toHaveLength(5);
    const third = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 5 }, TODAY, noRandom, newId);
    expect(third).toEqual({ status: 403, error: "daily_limit_reached" });
  });

  it("lets a new day start fresh", async () => {
    await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 20 }, TODAY, noRandom, newId);
    const nextDay = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 5 }, "2026-12-15", noRandom, newId);
    expect(isServiceError(nextDay)).toBe(false);
  });

  it("blocks free users from level 3", async () => {
    const result = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 3, count: 5 }, TODAY, noRandom, newId);
    expect(result).toEqual({ status: 403, error: "level_requires_paid" });
  });

  it("lets paid users take any level with no daily cap", async () => {
    const result = await startPractice(db, bank, "u1", "paid", { chapter: "Algebra", level: 3, count: 50 }, TODAY, noRandom, newId);
    if (isServiceError(result)) throw new Error(result.error);
    expect(result.questions).toHaveLength(30);
  });
});

describe("answerQuestion", () => {
  it("scores right, wrong and reveals the solution", async () => {
    const { db } = createTestDb();
    const bank = makeBank(5);
    await seedUser(db);
    const started = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 2 }, TODAY, noRandom, newId);
    if (isServiceError(started)) throw new Error(started.error);
    const [first, second] = started.questions;

    const right = await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: first.id, selected: "a" });
    const wrong = await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: second.id, selected: "b" });
    expect(right).toMatchObject({ result: "correct", solution: "because" });
    expect(wrong).toMatchObject({ result: "wrong", answer: "a" });
  });

  it("refuses answers to someone else's attempt", async () => {
    const { db } = createTestDb();
    const bank = makeBank(5);
    await seedUser(db, "owner");
    await seedUser(db, "intruder");
    const started = await startPractice(db, bank, "owner", "free", { chapter: "Algebra", level: 1, count: 1 }, TODAY, noRandom, newId);
    if (isServiceError(started)) throw new Error(started.error);
    const result = await answerQuestion(db, bank, "intruder", {
      attemptId: started.attemptId,
      questionId: started.questions[0].id,
      selected: "a",
    });
    expect(result).toEqual({ status: 404, error: "attempt_not_found" });
  });
});

describe("answerQuestion integrity", () => {
  const setup = async () => {
    const { db } = createTestDb();
    const bank = makeBank(5);
    await seedUser(db);
    const started = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 2 }, TODAY, noRandom, newId);
    if (isServiceError(started)) throw new Error(started.error);
    return { db, bank, started };
  };

  it("rejects a question that was not served in this attempt", async () => {
    const { db, bank, started } = await setup();
    const served = new Set(started.questions.map((q) => q.id));
    const other = bank.find((q) => q.level === 1 && !served.has(q.id))!;
    const result = await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: other.id, selected: "a" });
    expect(result).toEqual({ status: 404, error: "question_not_in_attempt" });
  });

  it("locks a practice answer after the first try", async () => {
    const { db, bank, started } = await setup();
    const input = { attemptId: started.attemptId, questionId: started.questions[0].id };
    await answerQuestion(db, bank, "u1", { ...input, selected: "b" });
    const again = await answerQuestion(db, bank, "u1", { ...input, selected: "a" });
    expect(again).toEqual({ status: 409, error: "already_answered" });
    expect(await progressFor(db, "u1")).toEqual([{ chapter: "Algebra", levels: { 1: { correct: 0, total: 1 } } }]);
  });

  it("does not count questions that were served but never answered", async () => {
    const { db } = await setup();
    expect(await progressFor(db, "u1")).toEqual([]);
  });
});

describe("progressFor", () => {
  it("reports correct and total per chapter and level", async () => {
    const { db } = createTestDb();
    const bank = makeBank(5);
    await seedUser(db);
    const started = await startPractice(db, bank, "u1", "free", { chapter: "Algebra", level: 1, count: 3 }, TODAY, noRandom, newId);
    if (isServiceError(started)) throw new Error(started.error);
    for (const q of started.questions) {
      await answerQuestion(db, bank, "u1", { attemptId: started.attemptId, questionId: q.id, selected: "a" });
    }
    const progress = await progressFor(db, "u1");
    expect(progress).toEqual([{ chapter: "Algebra", levels: { 1: { correct: 3, total: 3 } } }]);
  });
});

describe("database limits", () => {
  it("starts a 50-question session well inside 50 queries", async () => {
    const { db } = createTestDb();
    await seedUser(db);
    let queries = 0;
    const counting: Db = {
      first: (sql, params) => (queries++, db.first(sql, params)),
      all: (sql, params) => (queries++, db.all(sql, params)),
      run: (sql, params) => (queries++, db.run(sql, params)),
    };
    const result = await startPractice(counting, makeBank(60), "u1", "paid", { chapter: "Algebra", level: 1, count: 50 }, TODAY, noRandom, newId);
    if (isServiceError(result)) throw new Error(result.error);
    expect(result.questions).toHaveLength(50);
    expect(queries).toBeLessThan(10);
  });
});
