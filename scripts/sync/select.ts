import { FOLDER, type Drive, type DriveFile } from "./drive";

// Finds the volume banks: the newest copy of each volume across the dated "Final clean" folders.

export type VolumeFile = { file: DriveFile; volume: string; exam: "JEE Main" | "JEE Advanced" };

const VOLUME = /^JEE[ _](Main|Advanced)[ _]Vol[ _]?(\d+)[ _]Maths[ _](Bank|PYQ)\.docx$/i;

export const selectVolumeFiles = async (drive: Drive, rootId: string): Promise<VolumeFile[]> => {
  const newest = new Map<string, VolumeFile>();
  const folders = (await drive.list(rootId)).filter((f) => f.mimeType === FOLDER && /^Final clean\b/i.test(f.name.trim()));
  for (const folder of folders) {
    for (const file of await drive.list(folder.id)) {
      const match = file.name.match(VOLUME);
      if (file.mimeType === FOLDER || !match) continue;
      const exam = match[1].toLowerCase() === "main" ? "JEE Main" : "JEE Advanced";
      // A PYQ volume sits beside the practice volume of the same number.
      const volume = `${exam} Vol ${match[2]}${match[3].toUpperCase() === "PYQ" ? " PYQ" : ""}`;
      const current = newest.get(volume);
      if (!current || file.modifiedTime > current.file.modifiedTime) newest.set(volume, { file, volume, exam });
    }
  }
  return [...newest.values()].sort((a, b) => a.volume.localeCompare(b.volume));
};
