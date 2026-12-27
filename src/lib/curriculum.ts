import { useEffect, useState } from "react";
import { isLevelPassed } from "../../worker/lib/levels";
import type { ChapterProgress } from "../../worker/services/practice";
import type { Profile, Recommendation } from "../../worker/services/onboarding";
import { describeChapter, type ChapterInfo } from "../../shared/topics";
import { api } from "./api";

export type Chapter = ChapterInfo & { id: string; levels: number[]; unlocked: number; passed: number[] };
export type ProfileState = { profile: Profile | null; recommendations: Recommendation[]; checkAvailable: boolean };

export const chapterPath = (id: string) => `/chapter/${encodeURIComponent(id)}`;
export const practicePath = (id: string, level: number) => `/practice/${encodeURIComponent(id)}/${level}`;

// Every chapter in the bank with how far the student has got. null while loading.
export const useChapters = () => {
  const [chapters, setChapters] = useState<Chapter[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([
      api<{ chapters: { chapter: string; levels: number[]; unlockedLevels: number }[] }>("/api/chapters"),
      api<{ chapters: ChapterProgress[] }>("/api/progress"),
    ])
      .then(([list, progress]) =>
        setChapters(
          list.chapters.map(({ chapter, levels, unlockedLevels }) => {
            const stats = progress.chapters.find((p) => p.chapter === chapter)?.levels ?? {};
            return {
              ...describeChapter(chapter),
              id: chapter,
              levels,
              unlocked: unlockedLevels,
              passed: levels.filter((level) => stats[level] && isLevelPassed(stats[level])),
            };
          }),
        ),
      )
      .catch(() => setFailed(true));
  }, []);

  return { chapters, failed };
};

export const useProfile = () => {
  const [state, setState] = useState<ProfileState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<ProfileState>("/api/profile").then(setState).catch(() => setFailed(true));
  }, []);

  return { state, failed };
};

const SKIPPED = "onboarding-skipped";
export const skippedOnboarding = () => {
  try {
    return localStorage.getItem(SKIPPED) === "1";
  } catch {
    return true; // storage blocked: never redirect in a loop
  }
};
export const skipOnboarding = () => {
  try {
    localStorage.setItem(SKIPPED, "1");
  } catch {
    // Nothing to remember it in.
  }
};
