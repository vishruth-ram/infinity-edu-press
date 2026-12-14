export const CORRECT_MARKS = 4;
export const WRONG_MARKS = -1;

export type AnswerResult = "correct" | "wrong" | "unanswered";

export const markFor = (result: AnswerResult): number => {
  if (result === "correct") return CORRECT_MARKS;
  if (result === "wrong") return WRONG_MARKS;
  return 0;
};

export const scoreAnswers = (results: AnswerResult[]): number =>
  results.reduce((total, result) => total + markFor(result), 0);
