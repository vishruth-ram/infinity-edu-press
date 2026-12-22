import type { Question } from "../../shared/types";
import { gradeAnswer } from "./grade";
import { markFor, type AnswerResult } from "./scoring";

// The shape and marking of each mock test. The Advanced papers follow the 2025 pattern;
// IIT changes it most years, so check these numbers each spring.

export type Exam = "main" | "adv1" | "adv2";
type Section = { type: Question["type"]; count: number };
type ExamSpec = { title: string; bank: "main" | "advanced"; minutes: number; sections: Section[]; marking: string };

const ADVANCED_MARKING =
  "One correct: +3 / −1. Matching: +4 / −1. Number: +4, no penalty. Several correct: +4 for all, +1 for each if nothing wrong is ticked, otherwise −2.";

export const EXAMS: Record<Exam, ExamSpec> = {
  main: {
    title: "JEE Main",
    bank: "main",
    minutes: 60,
    sections: [{ type: "single", count: 20 }, { type: "numerical", count: 5 }],
    marking: "+4 for a right answer, −1 for a wrong one, 0 if you skip.",
  },
  adv1: {
    title: "JEE Advanced, Paper 1",
    bank: "advanced",
    minutes: 60,
    sections: [{ type: "single", count: 4 }, { type: "multiple", count: 3 }, { type: "numerical", count: 6 }, { type: "matching", count: 3 }],
    marking: ADVANCED_MARKING,
  },
  adv2: {
    title: "JEE Advanced, Paper 2",
    bank: "advanced",
    minutes: 60,
    sections: [{ type: "single", count: 4 }, { type: "multiple", count: 4 }, { type: "numerical", count: 8 }],
    marking: ADVANCED_MARKING,
  },
};

export const isExam = (value: unknown): value is Exam => typeof value === "string" && Object.hasOwn(EXAMS, value);

export type MarkResult = AnswerResult | "partial";
export type Marked = { result: MarkResult; marks: number; max: number };

// exam is null for mocks taken before there were separate exams.
export const examMarks = (exam: Exam | null, question: Pick<Question, "type" | "answer">, selected: string | null): Marked => {
  const result = gradeAnswer(question, selected);
  if (exam === null || exam === "main") return { result, marks: markFor(result), max: 4 };

  const max = question.type === "single" ? 3 : 4;
  if (result === "correct") return { result, marks: max, max };
  if (result === "unanswered") return { result, marks: 0, max };
  if (question.type === "numerical") return { result, marks: 0, max };
  if (question.type !== "multiple") return { result, marks: -1, max };

  const right = new Set(question.answer.split(","));
  const chosen = selected!.split(",");
  return chosen.every((letter) => right.has(letter))
    ? { result: "partial", marks: chosen.length, max }
    : { result, marks: -2, max };
};
