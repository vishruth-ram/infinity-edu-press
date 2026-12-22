import { describe, expect, it } from "vitest";
import { gradeAnswer } from "./grade";

const single = { type: "single", answer: "B" } as const;
const multiple = { type: "multiple", answer: "A,C" } as const;
const numerical = { type: "numerical", answer: "63" } as const;

describe("gradeAnswer", () => {
  it("marks a single choice", () => {
    expect(gradeAnswer(single, "B")).toBe("correct");
    expect(gradeAnswer(single, "A")).toBe("wrong");
  });

  it("needs every letter of a multiple-correct answer, in any order", () => {
    expect(gradeAnswer(multiple, "C,A")).toBe("correct");
    expect(gradeAnswer(multiple, "A")).toBe("wrong");
    expect(gradeAnswer(multiple, "A,B,C")).toBe("wrong");
  });

  it("compares numbers by value", () => {
    expect(gradeAnswer(numerical, "63.0")).toBe("correct");
    expect(gradeAnswer(numerical, " 63 ")).toBe("correct");
    expect(gradeAnswer(numerical, "62")).toBe("wrong");
    expect(gradeAnswer(numerical, "abc")).toBe("wrong");
  });

  it("accepts the typographic minus sign", () => {
    expect(gradeAnswer({ type: "numerical", answer: "-3" }, "−3")).toBe("correct");
  });

  it("treats nothing as unanswered", () => {
    expect(gradeAnswer(single, null)).toBe("unanswered");
    expect(gradeAnswer(numerical, "  ")).toBe("unanswered");
  });
});
