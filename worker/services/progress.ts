import type { Db } from "../db";

// The student's overall score and the chapters to work on, from every finished answer.

const MIN_ANSWERS = 5; // fewer than this says little about a chapter
const WEAK_BELOW = 70;
const WEAK_SHOWN = 5;

export type StudentReport = {
  answered: number;
  correct: number;
  accuracy: number | null;
  testsTaken: number;
  weak: { chapter: string; answered: number; accuracy: number }[];
};

const percent = (part: number, whole: number) => Math.round((100 * part) / whole);

export type ChapterStats = { chapter: string; answered: number; correct: number };

// Right and answered counts per chapter, from practice and finished tests.
export const chapterStats = (db: Db, userId: string): Promise<ChapterStats[]> =>
  db.all<{ chapter: string; answered: number; correct: number }>(
    `SELECT q.chapter AS chapter, COUNT(*) AS answered,
            SUM(CASE WHEN aa.result = 'correct' THEN 1 ELSE 0 END) AS correct
     FROM attempt_answers aa
     JOIN attempts a ON a.id = aa.attempt_id
     JOIN bank_questions q ON q.id = aa.question_id
     WHERE a.user_id = ? AND aa.selected IS NOT NULL AND aa.result IS NOT NULL
       AND (a.kind = 'practice' OR a.submitted_at IS NOT NULL)
     GROUP BY q.chapter`,
    [userId],
  );

export const studentReport = async (db: Db, userId: string): Promise<StudentReport> => {
  const chapters = await chapterStats(db, userId);
  const tests = await db.first<{ n: number }>(
    "SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND kind = 'mock' AND exam IS NOT 'check' AND submitted_at IS NOT NULL",
    [userId],
  );
  const answered = chapters.reduce((total, c) => total + c.answered, 0);
  const correct = chapters.reduce((total, c) => total + c.correct, 0);
  const weak = chapters
    .filter((c) => c.answered >= MIN_ANSWERS)
    .map((c) => ({ chapter: c.chapter, answered: c.answered, accuracy: percent(c.correct, c.answered) }))
    .filter((c) => c.accuracy < WEAK_BELOW)
    .sort((a, b) => a.accuracy - b.accuracy || b.answered - a.answered)
    .slice(0, WEAK_SHOWN);
  return { answered, correct, accuracy: answered ? percent(correct, answered) : null, testsTaken: tests?.n ?? 0, weak };
};
