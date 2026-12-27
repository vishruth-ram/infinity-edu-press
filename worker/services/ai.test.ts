import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "../testing/sqlite-db";
import type { Db } from "../db";
import { analyseAttempt, askDoubt, aiState, readReply, tidy, type Ask } from "./ai";
import { isServiceError } from "./practice";

const now = new Date("2026-12-27T06:00:00Z");

const seed = async (db: Db) => {
  await db.run("INSERT INTO users (id, email) VALUES ('u1', 'a@example.com'), ('u2', 'b@example.com')");
  await db.run(
    `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, pick, topic)
     VALUES ('q1', 'Probability', 'main', 1, 'numerical', 'the question', NULL, '7', 'the official solution', 0.5, 'Bayes')`,
  );
  await db.run("INSERT INTO attempts (id, user_id, kind, exam, started_at) VALUES ('t1', 'u1', 'mock', 'custom', ?)", [now.toISOString()]);
  await db.run("INSERT INTO attempt_answers (attempt_id, question_id) VALUES ('t1', 'q1')");
};
const finish = async (db: Db) => {
  await db.run("UPDATE attempt_answers SET selected = '3', result = 'wrong'");
  await db.run("UPDATE attempts SET submitted_at = ?", [now.toISOString()]);
};

describe("AI helper", () => {
  let db: Db;
  let prompts: string[];
  const ask: Ask = async (messages) => {
    prompts.push(messages.map((m) => m.content).join("\n"));
    return "an answer";
  };
  const doubt = (user = "u1", run: Ask = ask) => askDoubt(db, run, user, "free", { attemptId: "t1", questionId: "q1", question: "why?" }, now);

  beforeEach(async () => {
    db = createTestDb().db;
    prompts = [];
    await seed(db);
  });

  it("will not explain a question whose solution is still hidden", async () => {
    expect(await doubt()).toEqual({ status: 409, error: "not_revealed" });
    expect(prompts).toHaveLength(0);
  });

  it("answers from the official solution and saves the reply", async () => {
    await finish(db);
    expect(await doubt()).toMatchObject({ answer: "an answer", usage: { doubts: { used: 1, limit: 10 } } });
    expect(prompts[0]).toContain("the official solution");
    expect(prompts[0]).toContain("why?");
    expect((await aiState(db, "u1", "free", "t1", now)).messages).toHaveLength(1);
  });

  it("is only for the owner of the test", async () => {
    await finish(db);
    expect(await doubt("u2")).toEqual({ status: 404, error: "attempt_not_found" });
  });

  it("stops at the monthly limit", async () => {
    await finish(db);
    await db.run("INSERT INTO ai_usage VALUES ('u1', '2026-12', 10, 0)");
    expect(await doubt()).toEqual({ status: 403, error: "ai_limit_reached" });
    expect(prompts).toHaveLength(0);
  });

  it("does not count a failed call", async () => {
    await finish(db);
    const result = await doubt("u1", async () => {
      throw new Error("down");
    });
    expect(result).toEqual({ status: 502, error: "ai_unavailable" });
    expect((await aiState(db, "u1", "free", "t1", now)).usage.doubts.used).toBe(0);
  });

  it("analyses a test once, then shows the saved one for free", async () => {
    await finish(db);
    const first = await analyseAttempt(db, ask, "u1", "free", "t1", now);
    const again = await analyseAttempt(db, ask, "u1", "free", "t1", now);
    if (isServiceError(first) || isServiceError(again)) throw new Error("failed");
    expect(again.answer).toBe(first.answer);
    expect(again.usage.analyses).toEqual({ used: 1, limit: 2 });
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Bayes: 0 of 1");
  });

  it("turns the model's markdown and maths marks into ones the site can draw", () => {
    const raw = "### Step 1\n**Add** them:\n\\[\n\\frac{1}{2}\n\\]\nso \\(x=1\\).";
    expect(tidy(raw)).toBe("Step 1\nAdd them:\n$$\\frac{1}{2}$$\nso $x=1$.");
  });

  it("reads both reply shapes Workers AI uses", () => {
    expect(readReply({ response: " hi " })).toBe("hi");
    expect(readReply({ choices: [{ message: { content: "yo" } }] })).toBe("yo");
    expect(() => readReply({})).toThrow();
  });
});
