import { describe, expect, it } from "vitest";
import { isLevelPassed, unlockedLevels } from "./levels";

describe("isLevelPassed", () => {
  it("needs at least 10 answers", () => {
    expect(isLevelPassed({ correct: 9, total: 9 })).toBe(false);
  });

  it("passes at exactly 70% with 10 answers", () => {
    expect(isLevelPassed({ correct: 7, total: 10 })).toBe(true);
  });

  it("fails just below 70%", () => {
    expect(isLevelPassed({ correct: 6, total: 10 })).toBe(false);
  });
});

describe("unlockedLevels", () => {
  it("starts with level 1 only", () => {
    expect(unlockedLevels({})).toBe(1);
  });

  it("opens the next level after a pass, one at a time", () => {
    expect(unlockedLevels({ 1: { correct: 8, total: 10 } })).toBe(2);
    expect(unlockedLevels({ 1: { correct: 8, total: 10 }, 2: { correct: 5, total: 10 } })).toBe(2);
  });

  it("caps at 4 levels", () => {
    const passed = { correct: 10, total: 10 };
    expect(unlockedLevels({ 1: passed, 2: passed, 3: passed, 4: passed, 5: passed })).toBe(4);
  });
});

describe("unlockedLevels with gaps", () => {
  const passed = { correct: 10, total: 10 };

  it("skips a level the chapter has no questions for", () => {
    expect(unlockedLevels({ 1: passed }, [1, 3, 4])).toBe(3);
  });

  it("opens the first level the chapter does have", () => {
    expect(unlockedLevels({}, [2, 3])).toBe(2);
  });
});
