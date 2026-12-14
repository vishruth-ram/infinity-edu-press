import { describe, expect, it } from "vitest";
import { markFor, scoreAnswers } from "./scoring";

describe("scoring", () => {
  it("gives +4 for correct, -1 for wrong, 0 for unanswered", () => {
    expect(markFor("correct")).toBe(4);
    expect(markFor("wrong")).toBe(-1);
    expect(markFor("unanswered")).toBe(0);
  });

  it("adds up a whole attempt", () => {
    expect(scoreAnswers(["correct", "correct", "wrong", "unanswered"])).toBe(7);
  });
});
