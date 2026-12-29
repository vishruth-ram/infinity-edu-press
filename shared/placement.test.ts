import { describe, expect, it } from "vitest";
import katex from "katex";
import { AREAS } from "./topics";
import { gradeAnswer } from "../worker/lib/grade";
import { confidenceFrom, nextQuestion, QUIZ_AREAS, QUIZ_LENGTH } from "./placement";
import { PLACEMENT_QUESTIONS } from "./placement-questions";

const walk = (right: (index: number) => boolean) => {
  const results: boolean[] = [];
  const asked = [];
  for (let q = nextQuestion(results); q; q = nextQuestion(results)) {
    asked.push(q);
    results.push(right(results.length));
  }
  return { asked, results };
};

describe("starting quiz", () => {
  it("asks two different questions in each of the five areas", () => {
    const { asked } = walk(() => true);
    expect(asked).toHaveLength(QUIZ_LENGTH);
    expect(new Set(asked.map((q) => q.id)).size).toBe(10);
    expect(asked.map((q) => q.area)).toEqual(QUIZ_AREAS.flatMap((a) => [a, a]));
  });

  it("goes harder after a right answer and easier after a wrong one", () => {
    expect(walk(() => true).asked.slice(0, 2).map((q) => q.level)).toEqual([2, 3]);
    expect(walk(() => false).asked.slice(0, 2).map((q) => q.level)).toEqual([2, 1]);
  });

  it("rates each area by how many of its two were right", () => {
    const { results } = walk((i) => i < 3);
    expect(confidenceFrom(results)).toEqual({ algebra: 3, calculus: 2, coordinate: 1, trigonometry: 1, vectors: 1 });
  });

  it("has a gradable question at every level of every area", () => {
    for (const area of QUIZ_AREAS) {
      expect(AREAS.map((a) => a.id)).toContain(area);
      expect(PLACEMENT_QUESTIONS.filter((q) => q.area === area).map((q) => q.level).sort()).toEqual([1, 2, 3]);
    }
    for (const q of PLACEMENT_QUESTIONS) {
      expect(gradeAnswer(q, q.answer), q.id).toBe("correct");
      if (q.type === "single") expect(q.options![q.answer.charCodeAt(0) - 65], q.id).toBeDefined();
      for (const [, latex] of q.text.matchAll(/\$([^$]+)\$/g)) expect(() => katex.renderToString(latex), q.id).not.toThrow();
    }
  });
});
