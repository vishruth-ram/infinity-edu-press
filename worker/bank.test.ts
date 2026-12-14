import { describe, expect, it } from "vitest";
import { withLevels } from "./bank";

const q = (id: string, chapter = "Algebra") => ({
  id,
  volume: "V",
  chapter,
  text: "t",
  options: null,
  answer: "a",
  solution: "s",
  flags: [],
});

describe("withLevels", () => {
  it("splits each chapter into levels in id order", () => {
    const raw = Array.from({ length: 10 }, (_, i) => q(`Q${String(i).padStart(2, "0")}`));
    const levels = withLevels([...raw].reverse()).map((x) => [x.id, x.level]);
    expect(levels.slice(0, 4)).toEqual([["Q00", 1], ["Q01", 1], ["Q02", 2], ["Q03", 2]]);
    expect(levels[9]).toEqual(["Q09", 5]);
  });

  it("levels each chapter separately", () => {
    const leveled = withLevels([q("A1", "Algebra"), q("C1", "Calculus")]);
    expect(leveled.map((x) => x.level)).toEqual([1, 1]);
  });
});
