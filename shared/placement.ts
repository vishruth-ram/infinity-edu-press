import type { AreaId, Confidence } from "./topics";
import { PLACEMENT_QUESTIONS, type PlacementQuestion } from "./placement-questions";

export const QUIZ_AREAS = ["algebra", "calculus", "coordinate", "trigonometry", "vectors"] as const satisfies readonly AreaId[];
const PER_AREA = 2;
export const QUIZ_LENGTH = QUIZ_AREAS.length * PER_AREA;

// Each area opens with a medium question. The next is harder or easier by how that went.
export const nextQuestion = (results: boolean[]): PlacementQuestion | null => {
  if (results.length >= QUIZ_LENGTH) return null;
  const area = QUIZ_AREAS[Math.floor(results.length / PER_AREA)];
  const level = results.length % PER_AREA === 0 ? 2 : results[results.length - 1] ? 3 : 1;
  return PLACEMENT_QUESTIONS.find((q) => q.area === area && q.level === level) ?? null;
};

// None right: needs work (1). One: okay (2). Both: strong (3).
export const confidenceFrom = (results: boolean[]): Partial<Record<AreaId, Confidence>> =>
  Object.fromEntries(
    QUIZ_AREAS.map((area, i) => [area, 1 + results.slice(i * PER_AREA, (i + 1) * PER_AREA).filter(Boolean).length]),
  );
