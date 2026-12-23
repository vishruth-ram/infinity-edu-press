import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db";
import { createTestDb } from "../testing/sqlite-db";
import { studentReport } from "./progress";

describe("studentReport", () => {
  let db: Db;
  let n = 0;
  // Gives the student `right` correct and `wrong` incorrect answers in a chapter.
  const answers = async (chapter: string, right: number, wrong: number, kind = "practice", submitted: string | null = null) => {
    const attempt = `a${(n += 1)}`;
    await db.run("INSERT INTO attempts (id, user_id, kind, started_at, submitted_at) VALUES (?, 'u', ?, 'now', ?)", [attempt, kind, submitted]);
    for (let i = 0; i < right + wrong; i += 1) {
      const id = `${attempt}-${i}`;
      await db.run(
        `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, pick)
         VALUES (?, ?, 'main', 1, 'single', 't', NULL, 'A', 's', 0.5)`,
        [id, chapter],
      );
      await db.run("INSERT INTO attempt_answers (attempt_id, question_id, selected, result) VALUES (?, ?, 'A', ?)", [
        attempt, id, i < right ? "correct" : "wrong",
      ]);
    }
  };

  beforeEach(async () => {
    ({ db } = createTestDb());
    await db.run("INSERT INTO users (id, email) VALUES ('u', 'u@example.com')");
  });

  it("is empty for a new student", async () => {
    expect(await studentReport(db, "u")).toEqual({ answered: 0, correct: 0, accuracy: null, testsTaken: 0, weak: [] });
  });

  it("gives an overall score and the weakest chapters first", async () => {
    await answers("Limits", 1, 5);
    await answers("Vectors", 3, 3, "mock", "later");
    await answers("Circles", 9, 1);
    await answers("Sets", 0, 4); // too few answers to judge
    await answers("Hidden", 5, 0, "mock"); // a running test counts for nothing yet

    expect(await studentReport(db, "u")).toEqual({
      answered: 26,
      correct: 13,
      accuracy: 50,
      testsTaken: 1,
      weak: [
        { chapter: "Limits", answered: 6, accuracy: 17 },
        { chapter: "Vectors", answered: 6, accuracy: 50 },
      ],
    });
  });
});
