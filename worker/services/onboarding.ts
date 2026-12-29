import { AREAS, describeChapter, type AreaId, type Confidence, type Track } from "../../shared/topics";
import { chapterLevels, type ChapterLevels } from "../bank";
import type { Db } from "../db";
import { unlockedLevels } from "../lib/levels";
import { progressFor } from "./practice";
import { chapterStats, type ChapterStats } from "./progress";

const RECOMMENDED = 3;
const PER_AREA = 2;

export type Profile = { track: Track; confidence: Partial<Record<AreaId, Confidence>> };
export type Recommendation = { chapter: string; reason: string; level: number };

export const parseProfile = (body: unknown): Profile | null => {
  const { track, confidence } = (body ?? {}) as { track?: unknown; confidence?: unknown };
  if (track !== "main" && track !== "advanced" && track !== "both") return null;
  if (typeof confidence !== "object" || confidence === null) return null;
  const clean: Profile["confidence"] = {};
  for (const { id } of AREAS) {
    const value = (confidence as Record<string, unknown>)[id];
    if (value === 1 || value === 2 || value === 3) clean[id] = value;
  }
  return { track, confidence: clean };
};

export const saveProfile = async (db: Db, userId: string, { track, confidence }: Profile, now: Date) => {
  await db.run(
    `INSERT INTO profiles (user_id, track, confidence, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET track = excluded.track, confidence = excluded.confidence, updated_at = excluded.updated_at`,
    [userId, track, JSON.stringify(confidence), now.toISOString()],
  );
};

export const profileFor = async (db: Db, userId: string): Promise<Profile | null> => {
  const row = await db.first<{ track: Track; confidence: string }>("SELECT track, confidence FROM profiles WHERE user_id = ?", [userId]);
  return row ? { track: row.track, confidence: JSON.parse(row.confidence) as Profile["confidence"] } : null;
};

// The chapters of the chosen exam, or every chapter if that exam has none yet.
const inTrack = (chapters: ChapterLevels[], track: Track): ChapterLevels[] => {
  const chosen = chapters.filter((c) => track === "both" || describeChapter(c.chapter).exam === track);
  return chosen.length ? chosen : chapters;
};

// How well a student is likely to do before answering anything, by the starting quiz.
const PRIOR: Record<Confidence, number> = { 1: 0.25, 2: 0.55, 3: 0.8 };
const SAID: Record<Confidence, string> = { 1: "needs work", 2: "is going okay", 3: "is a strength to keep sharp" };
const PRIOR_WEIGHT = 2; // the guess counts as this many answers

const sum = (stats: ChapterStats[]) =>
  stats.reduce((t, s) => ({ answered: t.answered + s.answered, correct: t.correct + s.correct }), { answered: 0, correct: 0 });

export const rankChapters = (chapters: ChapterLevels[], profile: Profile, stats: ChapterStats[]) => {
  const byArea = (area: AreaId) => sum(stats.filter((s) => describeChapter(s.chapter).area === area));
  return inTrack(chapters, profile.track)
    .map(({ chapter, levels }) => {
      const { area, title } = describeChapter(chapter);
      const areaTitle = AREAS.find((a) => a.id === area)!.title;
      const said = profile.confidence[area] ?? 2;
      const areaStats = byArea(area);
      const areaKnown = areaStats.answered >= 3;
      const prior = areaKnown ? (PRIOR[said] + areaStats.correct / areaStats.answered) / 2 : PRIOR[said];
      const own = stats.find((s) => s.chapter === chapter) ?? { chapter, answered: 0, correct: 0 };
      const need = 1 - (own.correct + prior * PRIOR_WEIGHT) / (own.answered + PRIOR_WEIGHT);
      const reason =
        own.answered >= 2 && own.correct / own.answered < 0.7
          ? `You got ${own.correct} of ${own.answered} right in ${title}.`
          : areaKnown && areaStats.correct / areaStats.answered < 0.7
            ? `Your ${areaTitle} answers: ${areaStats.correct} of ${areaStats.answered} right.`
            : `${areaTitle} ${SAID[said]}.`;
      return { chapter, levels, area, need, reason };
    })
    .sort((a, b) => b.need - a.need || a.chapter.localeCompare(b.chapter));
};

export const recommend = async (db: Db, userId: string, profile: Profile): Promise<Recommendation[]> => {
  const [chapters, stats, progress] = [await chapterLevels(db), await chapterStats(db, userId), await progressFor(db, userId)];
  const perArea = new Map<AreaId, number>();
  const picked: Recommendation[] = [];
  for (const { chapter, levels, area, reason } of rankChapters(chapters, profile, stats)) {
    if (picked.length === RECOMMENDED) break;
    const used = perArea.get(area) ?? 0;
    if (used === PER_AREA) continue;
    perArea.set(area, used + 1);
    const level = unlockedLevels(progress.find((p) => p.chapter === chapter)?.levels ?? {}, levels);
    picked.push({ chapter, reason, level });
  }
  return picked;
};

