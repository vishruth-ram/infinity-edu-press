import { describe, expect, it } from "vitest";
import { levelFor, sampleRandom } from "./sample";

describe("sampleRandom", () => {
  it("returns n distinct items from the list", () => {
    const picked = sampleRandom([1, 2, 3, 4, 5], 3, () => 0.42);
    expect(picked).toHaveLength(3);
    expect(new Set(picked).size).toBe(3);
  });

  it("never returns more items than exist", () => {
    expect(sampleRandom([1, 2], 10)).toHaveLength(2);
  });

  it("does not change the original list", () => {
    const items = [1, 2, 3];
    sampleRandom(items, 3);
    expect(items).toEqual([1, 2, 3]);
  });
});

describe("levelFor", () => {
  it("splits 10 questions into 5 levels of 2", () => {
    const levels = Array.from({ length: 10 }, (_, i) => levelFor(i, 10));
    expect(levels).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it("puts the last question in level 5 even when uneven", () => {
    expect(levelFor(6, 7)).toBe(5);
  });
});
