export type Rng = () => number;

// Fisher-Yates shuffle on a copy, then take the first n items.
export const sampleRandom = <T>(items: readonly T[], n: number, rng: Rng = Math.random): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.max(0, Math.min(n, copy.length)));
};

// Splits a chapter's questions (in order) into equal levels 1..levelCount.
export const levelFor = (index: number, total: number, levelCount = 5): number =>
  Math.min(levelCount, Math.floor((index * levelCount) / total) + 1);
