import type { Question } from "../shared/types";
import type { Db } from "./db";
import { sampleRandom } from "./lib/sample";
import { EXAMS, type Exam } from "./lib/exams";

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
    "SELECT chapter, level FROM bank_levels ORDER BY chapter, level",
  );
  const chapters = new Map<string, number[]>();
  for (const row of rows) chapters.set(row.chapter, [...(chapters.get(row.chapter) ?? []), row.level]);
  return [...chapters].map(([chapter, levels]) => ({ chapter, levels }));
};

// SQL that keeps only the sources a student chose. No choice means every source.
const fromSources = (sources: readonly string[]) =>
  sources.length ? ` AND q.source_group IN (${sources.map(() => "?").join(", ")})` : "";

export const sourceGroups = (db: Db): Promise<{ group: string; questions: number }[]> =>
  db.all('SELECT source_group AS "group", SUM(questions) AS questions FROM bank_sources GROUP BY source_group ORDER BY source_group');

export const poolFor = (db: Db, chapter: string, level: number, sources: readonly string[] = []): Promise<Question[]> =>
  select(db, `WHERE q.active = 1 AND q.chapter = ? AND q.level = ?${fromSources(sources)}`, [chapter, level, ...sources]);

// Takes rows in their fixed random order from a random starting point, wrapping round.
export const draw = async (db: Db, where: string, params: unknown[], count: number): Promise<Question[]> => {
  const start = Math.random();
  const from = (side: ">=" | "<", limit: number) =>
    select(db, `WHERE q.active = 1 AND ${where} AND q.pick ${side} ? ORDER BY q.pick LIMIT ?`, [...params, start, limit]);
  const rows = await from(">=", count);
  return rows.length < count ? [...rows, ...(await from("<", count - rows.length))] : rows;
};

// A mock paper: each section's count of its type, mixed into no fixed order. A section short of its type is made up from the same exam.
export const paperFor = async (db: Db, exam: Exam, sources: readonly string[] = []): Promise<Question[]> => {
  const { bank, sections } = EXAMS[exam];
  const chosen = fromSources(sources);
  const paper: Question[] = [];
  for (const { type, count } of sections) paper.push(...(await draw(db, `q.exam = ? AND q.type = ?${chosen}`, [bank, type, ...sources], count)));

  const wanted = sections.reduce((total, section) => total + section.count, 0);
  if (paper.length < wanted) {
    const not = paper.length ? ` AND q.id NOT IN (${paper.map(() => "?").join(", ")})` : "";
    paper.push(...(await draw(db, `q.exam = ?${chosen}${not}`, [bank, ...sources, ...paper.map((q) => q.id)], wanted - paper.length)));
  }
  return sampleRandom(paper, paper.length);
};

export const attemptQuestions = (db: Db, attemptId: string): Promise<Question[]> =>
  select(db, "JOIN attempt_answers aa ON aa.question_id = q.id WHERE aa.attempt_id = ? ORDER BY aa.rowid", [attemptId]);
