import type { Question } from "../../shared/types";
import type { AnswerResult } from "./scoring";

const letters = (value: string): string =>
  value
    .split(",")
    .map((part) => part.trim())
    .sort()
    .join(",");

const sameNumber = (expected: string, given: string): boolean => {
  const difference = Math.abs(Number(expected) - Number(given.replace(/−/g, "-")));
  return Number.isFinite(difference) ? difference < 1e-6 : expected.trim() === given.trim();
};

export const gradeAnswer = (question: Pick<Question, "type" | "answer">, selected: string | null): AnswerResult => {
  if (selected === null || selected.trim() === "") return "unanswered";
  const matches =
    question.type === "numerical"
      ? sameNumber(question.answer, selected)
      : question.type === "multiple"
        ? letters(question.answer) === letters(selected)
        : question.answer === selected.trim();
  return matches ? "correct" : "wrong";
};
