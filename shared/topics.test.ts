import katex from "katex";
import { describe, expect, it } from "vitest";
import { ALL_GUIDES, describeChapter } from "./topics";

describe("describeChapter", () => {
  it("reads the exam from the chapter name", () => {
    expect(describeChapter("Limits (JEE Main)")).toMatchObject({ title: "Limits", exam: "main", area: "calculus" });
    expect(describeChapter("Circles (JEE Advanced)")).toMatchObject({ title: "Circles", exam: "advanced", area: "coordinate" });
  });

  it.each([
    ["Inverse Trigonometric Functions", "trigonometry"],
    ["Definite Integration", "calculus"],
    ["Application of Derivatives", "calculus"],
    ["Differential Equations", "calculus"],
    ["Sets, Relations and Functions", "algebra"],
    ["Complex Numbers and Quadratic Equations", "algebra"],
    ["Three Dimensional Geometry", "vectors"],
    ["Coordinate Geometry", "coordinate"],
  ])("puts %s under %s", (name, area) => {
    expect(describeChapter(name).area).toBe(area);
  });

  it("gives an unknown chapter no explanation", () => {
    expect(describeChapter("Chapter 9")).toEqual({ title: "Chapter 9", exam: null, area: "more", guide: null });
  });

  it("only holds formulas that render", () => {
    for (const formula of ALL_GUIDES.flatMap((g) => g.formulas)) {
      expect(formula.startsWith("$") && formula.endsWith("$")).toBe(true);
      expect(() => katex.renderToString(formula.slice(1, -1), { throwOnError: true })).not.toThrow();
    }
  });
});
