import { FOLDER, type Drive, type DriveFile } from "./drive";

// Finds one file per chapter: the newest copy across all the dated "Topic-wise" folders.
// Picking per chapter means a new folder that is still being filled hides nothing.

export type ChapterFile = { file: DriveFile; chapter: string };

const foldersIn = async (drive: Drive, parent: string, name: RegExp) =>
  (await drive.list(parent)).filter((f) => f.mimeType === FOLDER && name.test(f.name.trim()));

const chapterName = (fileName: string, exam: string): string => {
  const name = fileName
    .replace(/\.docx$/i, "")
    .replace(/^\d+\s*[.\-_]?\s*/, "")
    .replace(/\s*-\s*JEE (Main|Advanced)$/i, "")
    .trim();
  return `${name} (${exam})`;
};

export const selectChapterFiles = async (drive: Drive, rootId: string): Promise<ChapterFile[]> => {
  const newest = new Map<string, ChapterFile>();
  for (const dated of await foldersIn(drive, rootId, /^Topic-wise\b/i)) {
    for (const exam of ["JEE Main", "JEE Advanced"]) {
      for (const folder of await foldersIn(drive, dated.id, new RegExp(`^${exam}$`, "i"))) {
        for (const file of await drive.list(folder.id)) {
          if (file.mimeType === FOLDER || !/\.docx$/i.test(file.name) || file.name.startsWith("~")) continue;
          const chapter = chapterName(file.name, exam);
          const current = newest.get(chapter);
          if (!current || file.modifiedTime > current.file.modifiedTime) newest.set(chapter, { file, chapter });
        }
      }
    }
  }
  return [...newest.values()].sort((a, b) => a.chapter.localeCompare(b.chapter));
};
