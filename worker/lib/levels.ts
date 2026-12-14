export const LEVELS_PER_CHAPTER = 5;
export const LEVEL_PASS_RATIO = 0.7;
export const LEVEL_MIN_ANSWERS = 10;

export type LevelStats = { correct: number; total: number };

export const isLevelPassed = ({ correct, total }: LevelStats): boolean =>
  total >= LEVEL_MIN_ANSWERS && correct / total >= LEVEL_PASS_RATIO;

// Level 1 is always open. Level N+1 opens once Level N is passed.
export const unlockedLevels = (statsByLevel: Record<number, LevelStats>): number => {
  let unlocked = 1;
  while (unlocked < LEVELS_PER_CHAPTER) {
    const previous = statsByLevel[unlocked];
    if (!previous || !isLevelPassed(previous)) break;
    unlocked += 1;
  }
  return unlocked;
};
