import { beforeEach, describe, expect, it } from "vitest";
import { attemptQuestions, chapterLevels, paperFor, poolFor, sourceGroups } from "./bank";
import type { Db } from "./db";
import { createTestDb } from "./testing/sqlite-db";

describe("question bank", () => {
  let db: Db;
  const add = async (id: string, chapter: string, level: number, active = 1, options: string | null = '["a","b","c","d"]') => {
    await db.run(
      `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, active, pick)
       VALUES (?, ?, 'main', ?, 'single', ?, ?, 'A', 's', ?, 0.5)`,
      [id, chapter, level, `text ${id}`, options, active],
    );
    if (active) await db.run("INSERT OR IGNORE INTO bank_levels (chapter, level) VALUES (?, ?)", [chapter, level]);
  };

  beforeEach(async () => {
    ({ db } = createTestDb());
    await add("a1", "Algebra", 1);
    await add("a3", "Algebra", 3);
    await add("gone", "Algebra", 1, 0);
    await add("n1", "Numbers", 2, 1, null);
    await add("old", "Retired", 1, 0);
  });

  it("lists chapters and levels that still have questions", async () => {
    expect(await chapterLevels(db)).toEqual([
      { chapter: "Algebra", levels: [1, 3] },
      { chapter: "Numbers", levels: [2] },
    ]);
  });

  it("draws only active questions", async () => {
    expect((await poolFor(db, "Algebra", 1)).map((q) => q.id)).toEqual(["a1"]);
  });

  it("turns a row back into a question", async () => {
    expect((await poolFor(db, "Numbers", 2))[0]).toMatchObject({ options: null, type: "single", answer: "A" });
    expect((await poolFor(db, "Algebra", 1))[0].options).toEqual(["a", "b", "c", "d"]);
  });

  it("still finds a retired question that an attempt was served", async () => {
    await db.run("INSERT INTO users (id, email) VALUES ('u1', 'u1@example.com')");
    await db.run("INSERT INTO attempts (id, user_id, kind, started_at) VALUES ('t', 'u1', 'mock', 'now')");
    await db.run("INSERT INTO attempt_answers (attempt_id, question_id) VALUES ('t', 'gone')");
    expect((await attemptQuestions(db, "t")).map((q) => q.id)).toEqual(["gone"]);
  });

  it("draws an exam's mix of types in no fixed order, filling gaps from the same exam", async () => {
    const put = (id: string, exam: string, type: string, active = 1) =>
      db.run(
        `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, active, pick)
         VALUES (?, 'C', ?, 1, ?, 't', NULL, 'A', 's', ?, ?)`,
        [id, exam, type, active, Math.random()],
      );
    await db.run("DELETE FROM bank_questions");
    for (let i = 0; i < 30; i += 1) await put(`s${i}`, "main", "single");
    for (let i = 0; i < 2; i += 1) await put(`n${i}`, "main", "numerical");
    await put("retired", "main", "numerical", 0);
    await put("other", "advanced", "numerical");

    const numericalAt = new Set<string>();
    for (let run = 0; run < 20; run += 1) {
      const paper = await paperFor(db, "main");
      const ids = paper.map((q) => q.id);
      expect(new Set(ids).size).toBe(25);
      expect(paper.filter((q) => q.type === "numerical")).toHaveLength(2);
      numericalAt.add(paper.flatMap((q, i) => (q.type === "numerical" ? [i] : [])).join());
      expect(paper.filter((q) => q.type === "single")).toHaveLength(23);
      expect(ids).not.toContain("retired");
      expect(ids).not.toContain("other");
    }
    expect(numericalAt.size).toBeGreaterThan(1);
    expect((await paperFor(db, "adv1")).map((q) => q.id)).toEqual(["other"]);
  });

  it("narrows practice and papers to the chosen sources, and lists what there is to choose", async () => {
    await db.run("UPDATE bank_questions SET source_group = 'Leader' WHERE id = 'a1'");
    expect((await poolFor(db, "Algebra", 1, ["Leader"])).map((q) => q.id)).toEqual(["a1"]);
    expect(await poolFor(db, "Algebra", 1, ["Enthusiast"])).toEqual([]);
    expect((await paperFor(db, "main", ["Leader"])).map((q) => q.id)).toEqual(["a1"]);

    await db.run("INSERT INTO bank_sources VALUES ('v1', 'Leader', 2), ('v2', 'Leader', 3), ('v2', 'Enthusiast', 9)");
    expect(await sourceGroups(db)).toEqual([
      { group: "Enthusiast", questions: 9 },
      { group: "Leader", questions: 5 },
    ]);
  });
});
