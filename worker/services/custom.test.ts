import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "../testing/sqlite-db";
import type { Db } from "../db";
import { customTest, reviewAttempt, topicTree } from "./custom";
import { answerQuestion, isServiceError } from "./practice";
import { submitMock } from "./mock";
import { attemptQuestions } from "../bank";

const now = new Date("2026-12-27T06:00:00Z");
const CH = "Probability (JEE Main)";

const seed = async (db: Db) => {
  await db.run("INSERT INTO users (id, email) VALUES ('u1', 'a@example.com'), ('u2', 'b@example.com')");
  const add = (id: string, topic: string, level: number) =>
    db.run(
      `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, pick, topic, active)
       VALUES (?, ?, 'main', ?, 'numerical', 'q', NULL, '1', 'because', 0.5, ?, 1)`,
      [id, CH, level, topic],
    );
  await add("a1", "Bayes", 1);
  await add("a2", "Bayes", 3);
  await add("b1", "Events", 1);
  await db.run("INSERT INTO bank_levels VALUES (?, 1), (?, 3)", [CH, CH]);
  await db.run("INSERT INTO bank_topics VALUES (?, 'Bayes', 1, 1), (?, 'Bayes', 3, 1), (?, 'Events', 1, 1)", [CH, CH, CH]);
};

const pick = (topic: string | null) => [{ chapter: CH, topic }];
const served = (result: Awaited<ReturnType<typeof customTest>>) => {
  if (isServiceError(result)) throw new Error(result.error);
  return result.questions.map((q) => q.id).sort();
};

describe("custom tests", () => {
  let db: Db;
  beforeEach(async () => {
    db = createTestDb().db;
    await seed(db);
  });

  const start = (plan: "free" | "paid", topic: string | null, level: number | null = null, count = 10) =>
    customTest(db, "u1", plan, { picks: pick(topic), count, level, kind: "practice" }, now);

  it("draws only from the picked sub-topic", async () => {
    expect(served(await start("paid", "Bayes"))).toEqual(["a1", "a2"]);
  });

  it("takes the whole chapter when no sub-topic is named", async () => {
    expect(served(await start("paid", null))).toEqual(["a1", "a2", "b1"]);
  });

  it("keeps free students to levels 1 and 2", async () => {
    expect(served(await start("free", null))).toEqual(["a1", "b1"]);
    expect(await start("free", null, 3)).toEqual({ status: 403, error: "level_requires_paid" });
  });

  it("counts against the free daily limit", async () => {
    await db.run("INSERT INTO daily_usage VALUES ('u1', '2026-12-27', 19)");
    expect(served(await start("free", null))).toHaveLength(1);
    expect(await start("free", null)).toEqual({ status: 403, error: "daily_limit_reached" });
  });

  it("shows the review only after submitting, and only to its owner", async () => {
    const test = await start("paid", null);
    if (isServiceError(test)) throw new Error(test.error);
    const id = test.attemptId;
    expect(await reviewAttempt(db, "u1", id)).toEqual({ status: 409, error: "attempt_unfinished" });
    await answerQuestion(db, await attemptQuestions(db, id), "u1", { attemptId: id, questionId: "a1", selected: "1" });
    await submitMock(db, await attemptQuestions(db, id), "u1", id, now);
    expect(await reviewAttempt(db, "u2", id)).toEqual({ status: 404, error: "attempt_not_found" });
    const review = await reviewAttempt(db, "u1", id);
    if (isServiceError(review)) throw new Error(review.error);
    expect(review.questions.find((q) => q.id === "a1")).toMatchObject({ result: "correct", selected: "1", solution: "because", topic: "Bayes" });
    expect(review.topics).toContainEqual({ chapter: CH, topic: "Bayes", correct: 1, total: 2 });
  });

  it("lists the tree with the student's own accuracy", async () => {
    const test = await start("paid", "Events");
    if (isServiceError(test)) throw new Error(test.error);
    const id = test.attemptId;
    await answerQuestion(db, await attemptQuestions(db, id), "u1", { attemptId: id, questionId: "b1", selected: "2" });
    await submitMock(db, await attemptQuestions(db, id), "u1", id, now);
    const [chapter] = await topicTree(db, "u1");
    expect(chapter).toMatchObject({ chapter: CH, levels: [1, 3] });
    expect(chapter.topics).toEqual([
      { topic: "Bayes", levels: { 1: 1, 3: 1 }, answered: 0, correct: 0 },
      { topic: "Events", levels: { 1: 1 }, answered: 1, correct: 0 },
    ]);
  });
});
