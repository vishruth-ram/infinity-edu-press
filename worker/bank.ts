import type { Question } from "../shared/types";
import { levelFor } from "./lib/sample";

type RawQuestion = Omit<Question, "level" | "type">;

// All question JSON files are bundled into the Worker at build time.
const files = import.meta.glob<RawQuestion[]>("../data/questions/*.json", {
  eager: true,
  import: "default",
});

// Levels are not in the source files yet. Each chapter's questions, sorted by id,
// are split into five equal levels. Once the bank has real difficulty tags, use them.
export const withLevels = (raw: readonly RawQuestion[]): Question[] => {
  const byChapter = new Map<string, RawQuestion[]>();
  for (const question of raw) {
    byChapter.set(question.chapter, [...(byChapter.get(question.chapter) ?? []), question]);
  }
  const leveled: Question[] = [];
  for (const questions of byChapter.values()) {
    const sorted = [...questions].sort((a, b) => a.id.localeCompare(b.id));
    sorted.forEach((question, index) => {
      leveled.push({ ...question, type: "single", level: levelFor(index, sorted.length) });
    });
  }
  return leveled;
};

export const allQuestions: readonly Question[] = withLevels(Object.values(files).flat());

export const chaptersOf = (questions: readonly Question[]): string[] =>
  [...new Set(questions.map((q) => q.chapter))].sort();
