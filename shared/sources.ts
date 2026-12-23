// The banks name the test or set each question came from, in hundreds of spellings. Students
// choose between these few families of names.
const GROUPS: [RegExp, string][] = [
  [/^Chapterwise/i, "Chapterwise tests"],
  [/Enthusiast|^Enth |^SRGBT/i, "Enthusiast"],
  [/^RA Exclusive/i, "RA Exclusive bank"],
  [/^Leader/i, "Leader"],
  [/\b(GTA|GTM|AITS)\b/i, "Full syllabus tests"],
  [/^FJ/i, "FJ series"],
  [/\bSTAR\b|Super/i, "Star and Super batch tests"],
];

export const sourceGroup = (source: string | undefined): string =>
  GROUPS.find(([pattern]) => pattern.test(source ?? ""))?.[1] ?? "Other tests";
