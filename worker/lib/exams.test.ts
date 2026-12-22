import { describe, expect, it } from "vitest";
import { EXAMS, examMarks } from "./exams";

const single = { type: "single", answer: "B" } as const;
const matching = { type: "matching", answer: "B" } as const;
const numerical = { type: "numerical", answer: "63" } as const;
const multiple = { type: "multiple", answer: "A,B,D" } as const;

describe("EXAMS", () => {
  it("has each paper's sections", () => {
    const shape = (exam: keyof typeof EXAMS) => EXAMS[exam].sections.map((s) => `${s.count} ${s.type}`);
    expect(shape("main")).toEqual(["20 single", "5 numerical"]);
    expect(shape("adv1")).toEqual(["4 single", "3 multiple", "6 numerical", "3 matching"]);
    expect(shape("adv2")).toEqual(["4 single", "4 multiple", "8 numerical"]);
  });
});

describe("examMarks", () => {
  it.each([
    ["main", single, "B", "correct", 4, 4],
    ["main", single, "A", "wrong", -1, 4],
    ["main", numerical, "1", "wrong", -1, 4],
    ["adv1", single, "B", "correct", 3, 3],
    ["adv1", single, "A", "wrong", -1, 3],
    ["adv1", matching, "A", "wrong", -1, 4],
    ["adv1", matching, "B", "correct", 4, 4],
    ["adv1", numerical, "1", "wrong", 0, 4],
    ["adv2", multiple, "D,B,A", "correct", 4, 4],
    ["adv2", multiple, "A,D", "partial", 2, 4],
    ["adv2", multiple, "B", "partial", 1, 4],
    ["adv2", multiple, "A,C", "wrong", -2, 4],
    ["adv2", multiple, null, "unanswered", 0, 4],
    [null, single, "A", "wrong", -1, 4],
  ] as const)("%s marks %j with %s", (exam, question, selected, result, marks, max) => {
    expect(examMarks(exam, question, selected)).toEqual({ result, marks, max });
  });
});
