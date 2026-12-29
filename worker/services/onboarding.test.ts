import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db";
import { createTestDb } from "../testing/sqlite-db";
import { parseProfile, profileFor, rankChapters, recommend, saveProfile } from "./onboarding";

const NOW = new Date("2026-12-27T10:00:00Z");
const CHAPTERS = ["Limits (JEE Main)", "Circles (JEE Main)", "Probability (JEE Main)", "Vectors (JEE Advanced)"].map((chapter) => ({ chapter, levels: [1, 2] }));

describe("rankChapters", () => {
  const profile = { track: "main" as const, confidence: { calculus: 3, coordinate: 1, algebra: 2 } as const };

  it("puts a chapter with low scores above a confident untried one, and says why", () => {
    const ranked = rankChapters(CHAPTERS, profile, [{ chapter: "Probability (JEE Main)", answered: 10, correct: 1 }]);
    expect(ranked.map((r) => r.chapter)).toEqual(["Probability (JEE Main)", "Circles (JEE Main)", "Limits (JEE Main)"]);
    expect(ranked[0].reason).toBe("You got 1 of 10 right in Probability.");
    expect(ranked[1].reason).toBe("Coordinate geometry needs work.");
  });

  it("uses every chapter when the chosen exam has none", () => {
    expect(rankChapters([CHAPTERS[3]], profile, [])).toHaveLength(1);
  });
});

describe("parseProfile", () => {
  it("keeps only known areas and ratings", () => {
    expect(parseProfile({ track: "both", confidence: { algebra: 1, calculus: 9, nonsense: 2 } })).toEqual({ track: "both", confidence: { algebra: 1 } });
    expect(parseProfile({ track: "x", confidence: {} })).toBeNull();
    expect(parseProfile(null)).toBeNull();
  });
});

describe("onboarding with the bank", () => {
  let db: Db;

  beforeEach(async () => {
    ({ db } = createTestDb());
    await db.run("INSERT INTO users (id, email) VALUES ('u', 'u@example.com')");
    for (const { chapter } of CHAPTERS) {
      await db.run("INSERT INTO bank_levels (chapter, level) VALUES (?, 1)", [chapter]);
      for (let i = 0; i < 5; i += 1) {
        await db.run(
          `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, pick)
           VALUES (?, ?, 'main', 1, 'numerical', 't', NULL, '1', 's', ?)`,
          [`${chapter}-${i}`, chapter, i / 5],
        );
      }
    }
  });

  it("saves the profile and recommends three chapters", async () => {
    await saveProfile(db, "u", { track: "main", confidence: { algebra: 1 } }, NOW);
    const profile = (await profileFor(db, "u"))!;
    const picks = await recommend(db, "u", profile);
    expect(picks).toHaveLength(3);
    expect(picks[0]).toEqual({ chapter: "Probability (JEE Main)", level: 1, reason: "Algebra needs work." });
  });

});
