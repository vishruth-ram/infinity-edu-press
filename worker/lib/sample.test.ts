import { describe, expect, it } from "vitest";
import { sampleRandom } from "./sample";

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
