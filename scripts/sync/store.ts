import type { Question } from "../../shared/types";
import type { Db } from "../../worker/db";
import type { Drive } from "./drive";
import { parseDocx, type Parsed } from "./parse";
import { subtopicGroup } from "../../shared/subtopics";
import { selectVolumeFiles } from "./select";

// Bump this when the parser improves, so unchanged files are read again.
export const PARSER_VERSION = 5;

const READABLE_SHARE = 0.8;
const ROWS_PER_INSERT = 6; // D1 allows 100 bound values per statement.
const IDS_PER_UPDATE = 90;
// More volumes vanishing than this looks like a moved or renamed folder.
const MAX_REMOVED_VOLUMES = 3;

const examOf = (chapter: string) => (chapter.endsWith("(JEE Advanced)") ? "advanced" : "main");

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

const save = async (db: Db, volume: string, questions: Question[]) => {
  for (const group of chunks(questions, ROWS_PER_INSERT)) {
    await db.run(
      `INSERT INTO bank_questions (id, chapter, exam, level, type, text, options, answer, solution, pick, source, source_group, volume, subtopic, topic, active)
       VALUES ${group.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)").join(", ")}
       ON CONFLICT (id) DO UPDATE SET active = 1, source = excluded.source, source_group = excluded.source_group, volume = excluded.volume, subtopic = excluded.subtopic, topic = excluded.topic`,
      group.flatMap((q) => [
        q.id, q.chapter, examOf(q.chapter), q.level, q.type, q.text, q.options && JSON.stringify(q.options), q.answer, q.solution,
        parseInt(q.id.slice(0, 8), 16) / 2 ** 32, q.source ?? null, volume.endsWith(" PYQ") ? "PYQ" : "Practice", volume, q.subtopic ?? null, subtopicGroup(q.chapter, q.subtopic),
      ]),
    );
  }
};

const retireAllExcept = async (db: Db, ids: string[], keep: Set<string>) => {
  for (const group of chunks(ids.filter((id) => !keep.has(id)), IDS_PER_UPDATE)) {
    await db.run(`UPDATE bank_questions SET active = 0 WHERE id IN (${group.map(() => "?").join(", ")})`, group);
  }
};

const activeIn = (db: Db, volume: string) =>
  db.all<{ id: string; chapter: string }>("SELECT id, chapter FROM bank_questions WHERE volume = ? AND active = 1", [volume]);

const recordLevels = async (db: Db, chapters: Iterable<string>) => {
  for (const chapter of new Set(chapters)) {
    await db.run("DELETE FROM bank_levels WHERE chapter = ?", [chapter]);
    await db.run(
      "INSERT INTO bank_levels (chapter, level) SELECT DISTINCT chapter, level FROM bank_questions WHERE chapter = ? AND active = 1",
      [chapter],
    );
    await db.run("DELETE FROM bank_topics WHERE chapter = ?", [chapter]);
    await db.run(
      `INSERT INTO bank_topics (chapter, topic, level, questions)
       SELECT chapter, topic, level, COUNT(*) FROM bank_questions
       WHERE chapter = ? AND active = 1 AND topic IS NOT NULL GROUP BY topic, level`,
      [chapter],
    );
  }
};

const recordSources = async (db: Db, volume: string) => {
  await db.run("DELETE FROM bank_sources WHERE volume = ?", [volume]);
  await db.run(
    `INSERT INTO bank_sources (volume, source_group, questions)
     SELECT volume, source_group, COUNT(*) FROM bank_questions WHERE volume = ? AND active = 1 GROUP BY source_group`,
    [volume],
  );
};

export type SyncResult = { updated: string[]; failed: string[]; skipped: { chapter: string; n: number; reason: string }[] };

export const syncBank = async (
  db: Db,
  drive: Drive,
  rootId: string,
  options: { allowBigRemoval?: boolean; rereadAll?: boolean } = {},
): Promise<SyncResult> => {
  const selected = await selectVolumeFiles(drive, rootId);
  // An empty listing means a sharing or folder mistake, not that every volume was removed.
  if (selected.length === 0) throw new Error("no volume banks found in the Drive folder");

  // bank_files.chapter holds the volume's name.
  const seen = new Map(
    (await db.all<{ chapter: string; file_id: string; version: string }>("SELECT chapter, file_id, version FROM bank_files")).map(
      (row) => [row.chapter, `${row.file_id} ${row.version}`],
    ),
  );
  const result: SyncResult = { updated: [], failed: [], skipped: [] };

  for (const { file, volume, exam } of selected) {
    const version = `${file.modifiedTime}#${PARSER_VERSION}`;
    if (!options.rereadAll && seen.get(volume) === `${file.id} ${version}`) continue;

    let parsed: Parsed;
    try {
      parsed = parseDocx(await drive.download(file.id), volume, exam);
    } catch (error) {
      console.error(`${volume}: ${error instanceof Error ? error.message : error}`);
      result.failed.push(volume);
      continue;
    }
    result.skipped.push(...parsed.skipped.map((s) => ({ chapter: volume, ...s })));
    if (parsed.questions.length === 0 || parsed.questions.length < parsed.keyCount * READABLE_SHARE) {
      console.error(`${volume}: only ${parsed.questions.length} of ${parsed.keyCount} questions readable, keeping the old version`);
      result.failed.push(volume);
      continue;
    }

    // Order matters: if this stops half way, the file is not marked as read and the next run repairs it.
    const before = await activeIn(db, volume);
    await save(db, volume, parsed.questions);
    await retireAllExcept(db, before.map((q) => q.id), new Set(parsed.questions.map((q) => q.id)));
    await recordLevels(db, [...before, ...parsed.questions].map((q) => q.chapter));
    await recordSources(db, volume);
    await db.run(
      `INSERT INTO bank_files (chapter, file_id, version) VALUES (?, ?, ?)
       ON CONFLICT (chapter) DO UPDATE SET file_id = excluded.file_id, version = excluded.version`,
      [volume, file.id, version],
    );
    result.updated.push(volume);
  }

  const present = new Set(selected.map((s) => s.volume));
  const gone = [...seen.keys()].filter((volume) => !present.has(volume));
  if (gone.length > MAX_REMOVED_VOLUMES && !options.allowBigRemoval) {
    result.failed.push(`${gone.length} volumes are missing from Drive, so nothing was removed`);
    return result;
  }
  for (const volume of gone) {
    const before = await activeIn(db, volume);
    await retireAllExcept(db, before.map((q) => q.id), new Set());
    await recordLevels(db, before.map((q) => q.chapter));
    await recordSources(db, volume);
    await db.run("DELETE FROM bank_files WHERE chapter = ?", [volume]);
  }
  return result;
};
