import { describe, expect, it } from "vitest";
import { MIXED, subtopicGroup } from "./subtopics";

describe("subtopicGroup", () => {
  it("gathers differently written names into one group", () => {
    const names = ["Bayes’ theorem", "Bayes theorem", "Total probability and Bayes"];
    expect(new Set(names.map((n) => subtopicGroup("Probability (JEE Main)", n)))).toEqual(new Set(["Bayes' theorem and total probability"]));
  });

  it("uses the chapter's own rules, whichever exam it is for", () => {
    expect(subtopicGroup("Parabola (JEE Advanced)", "Normal chord")).toBe("Normals");
    expect(subtopicGroup("Circles", "Chord of contact")).toBe("Chords and polar");
  });

  it("puts unknown names, unknown chapters and mixed questions under Mixed", () => {
    expect(subtopicGroup("Probability", "Something else entirely")).toBe(MIXED);
    expect(subtopicGroup("Knot theory", "Knots")).toBe(MIXED);
    expect(subtopicGroup("Probability", "Mixed: Bayes and matrices")).toBe(MIXED);
    expect(subtopicGroup("Probability", undefined)).toBe(MIXED);
  });
});
