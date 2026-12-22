import type { Question } from "../shared/types";
import type { Db } from "./db";

// Reads the question bank that the Drive sync keeps in D1. Retired questions are only
// visible to the attempts that were already served them.

type BankRow = {
  id: string;
  chapter: string;
  level: number;
  type: Question["type"];
  text: string;
  options: string | null;
  answer: string;
  solution: string;
};

const COLUMNS = "q.id, q.chapter, q.level, q.type, q.text, q.options, q.answer, q.solution";

const toQuestion = (row: BankRow): Question => ({
  ...row,
  volume: "Drive",
  options: row.options === null ? null : (JSON.parse(row.options) as string[]),
  flags: [],
});

const select = async (db: Db, rest: string, params: unknown[]): Promise<Question[]> =>
  (await db.all<BankRow>(`SELECT ${COLUMNS} FROM bank_questions q ${rest}`, params)).map(toQuestion);

export type ChapterLevels = { chapter: string; levels: number[] };

export const chapterLevels = async (db: Db): Promise<ChapterLevels[]> => {
  const rows = await db.all<{ chapter: string; level: number }>(
    "SELECT DISTINCT chapter, level FROM bank_questions WHERE active = 1 ORDER BY chapter, level",
  );
  const chapters = new Map<string, number[]>();
  for (const row of rows) chapters.set(row.chapter, [...(chapters.get(row.chapter) ?? []), row.level]);
  return [...chapters].map(([chapter, levels]) => ({ chapter, levels }));
};

export const poolFor = (db: Db, chapter: string, level: number): Promise<Question[]> =>
  select(db, "WHERE q.active = 1 AND q.chapter = ? AND q.level = ?", [chapter, level]);

export const randomQuestions = (db: Db, count: number): Promise<Question[]> =>
  select(db, "WHERE q.active = 1 ORDER BY RANDOM() LIMIT ?", [count]);

export const attemptQuestions = (db: Db, attemptId: string): Promise<Question[]> =>
  select(db, "JOIN attempt_answers aa ON aa.question_id = q.id WHERE aa.attempt_id = ?", [attemptId]);
