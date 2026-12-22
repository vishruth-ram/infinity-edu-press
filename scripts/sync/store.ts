import type { Question } from "../../shared/types";
import type { Db } from "../../worker/db";
import type { Drive } from "./drive";
import { parseDocx, type Parsed } from "./parse";
import { selectChapterFiles } from "./select";

// Bump this when the parser improves, so unchanged files are read again.
export const PARSER_VERSION = 1;

const READABLE_SHARE = 0.8;
const ROWS_PER_INSERT = 9; // D1 allows 100 bound values per statement.
const IDS_PER_UPDATE = 90;
// More chapters vanishing than this looks like a moved or renamed folder.
const MAX_REMOVED_CHAPTERS = 3;

const examOf = (chapter: string) => (chapter.endsWith("(JEE Advanced)") ? "advanced" : "main");

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

const save = async (db: Db, questions: Question[]) => {
  for (const group of chunks(questions, ROWS_PER_INSERT)) {
    await db.run(
      `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, pick, active)
       VALUES ${group.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)").join(", ")}
       ON CONFLICT (id) DO UPDATE SET active = 1`,
      group.flatMap((q) => [
        q.id, q.chapter, examOf(q.chapter), q.level, q.type, q.text, q.options && JSON.stringify(q.options), q.answer, q.solution,
        parseInt(q.id.slice(0, 8), 16) / 2 ** 32,
      ]),
    );
  }
};

const retireAllExcept = async (db: Db, chapter: string, keep: Set<string>) => {
  const active = await db.all<{ id: string }>("SELECT id FROM bank_questions WHERE chapter = ? AND active = 1", [chapter]);
  for (const group of chunks(active.map((row) => row.id).filter((id) => !keep.has(id)), IDS_PER_UPDATE)) {
    await db.run(`UPDATE bank_questions SET active = 0 WHERE id IN (${group.map(() => "?").join(", ")})`, group);
  }
};

const recordLevels = async (db: Db, chapter: string) => {
  await db.run("DELETE FROM bank_levels WHERE chapter = ?", [chapter]);
  await db.run(
    "INSERT INTO bank_levels (chapter, level) SELECT DISTINCT chapter, level FROM bank_questions WHERE chapter = ? AND active = 1",
    [chapter],
  );
};

export type SyncResult = { updated: string[]; failed: string[]; skipped: { chapter: string; n: number; reason: string }[] };

export const syncBank = async (
  db: Db,
  drive: Drive,
  rootId: string,
  options: { allowBigRemoval?: boolean } = {},
): Promise<SyncResult> => {
  const selected = await selectChapterFiles(drive, rootId);
  // An empty listing means a sharing or folder mistake, not that every chapter was removed.
  if (selected.length === 0) throw new Error("no chapter files found in the Drive folder");

  const seen = new Map(
    (await db.all<{ chapter: string; file_id: string; version: string }>("SELECT chapter, file_id, version FROM bank_files")).map(
      (row) => [row.chapter, `${row.file_id} ${row.version}`],
    ),
  );
  const result: SyncResult = { updated: [], failed: [], skipped: [] };

  for (const { file, chapter } of selected) {
    const version = `${file.modifiedTime}#${PARSER_VERSION}`;
    if (seen.get(chapter) === `${file.id} ${version}`) continue;

    let parsed: Parsed;
    try {
      parsed = parseDocx(await drive.download(file.id), chapter);
    } catch (error) {
      console.error(`${chapter}: ${error instanceof Error ? error.message : error}`);
      result.failed.push(chapter);
      continue;
    }
    result.skipped.push(...parsed.skipped.map((s) => ({ chapter, ...s })));
    if (parsed.questions.length === 0 || parsed.questions.length < parsed.keyCount * READABLE_SHARE) {
      console.error(`${chapter}: only ${parsed.questions.length} of ${parsed.keyCount} questions readable, keeping the old version`);
      result.failed.push(chapter);
      continue;
    }

    // Order matters: if this stops half way, the file is not marked as read and the next run repairs it.
    await save(db, parsed.questions);
    await retireAllExcept(db, chapter, new Set(parsed.questions.map((q) => q.id)));
    await recordLevels(db, chapter);
    await db.run(
      `INSERT INTO bank_files (chapter, file_id, version) VALUES (?, ?, ?)
       ON CONFLICT (chapter) DO UPDATE SET file_id = excluded.file_id, version = excluded.version`,
      [chapter, file.id, version],
    );
    result.updated.push(chapter);
  }

  const present = new Set(selected.map((s) => s.chapter));
  const gone = [...seen.keys()].filter((chapter) => !present.has(chapter));
  if (gone.length > MAX_REMOVED_CHAPTERS && !options.allowBigRemoval) {
    result.failed.push(`${gone.length} chapters are missing from Drive, so nothing was removed`);
    return result;
  }
  for (const chapter of gone) {
    await retireAllExcept(db, chapter, new Set());
    await recordLevels(db, chapter);
    await db.run("DELETE FROM bank_files WHERE chapter = ?", [chapter]);
  }
  return result;
};
