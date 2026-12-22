export const LEVELS_PER_CHAPTER = 4;
export const LEVEL_PASS_RATIO = 0.7;
export const LEVEL_MIN_ANSWERS = 10;

export type LevelStats = { correct: number; total: number };

export const isLevelPassed = ({ correct, total }: LevelStats): boolean =>
  total >= LEVEL_MIN_ANSWERS && correct / total >= LEVEL_PASS_RATIO;

const ALL_LEVELS = Array.from({ length: LEVELS_PER_CHAPTER }, (_, i) => i + 1);

// The chapter's first level is always open. Each pass opens the next level it has questions for.
export const unlockedLevels = (statsByLevel: Record<number, LevelStats>, available: readonly number[] = ALL_LEVELS): number => {
  let unlocked = available[0] ?? 1;
  for (const next of available.slice(1)) {
    const previous = statsByLevel[unlocked];
    if (!previous || !isLevelPassed(previous)) break;
    unlocked = next;
  }
  return unlocked;
};
