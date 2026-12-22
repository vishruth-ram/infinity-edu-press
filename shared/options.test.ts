import { describe, expect, it } from "vitest";
import { shownAnswer, shuffledOrder } from "./options";

const plain = ["1", "2", "3", "4"];
const rng = () => 0; // Fisher–Yates with 0 rotates the list

describe("option shuffling", () => {
  it("moves options around", () => {
    expect(shuffledOrder(plain, "Add them.", rng)).toEqual([1, 2, 3, 0]);
  });

  it("keeps 'none of these' and 'all of the above' where they are", () => {
    expect(shuffledOrder(["1", "2", "3", "None of these"], "", rng)).toEqual([1, 2, 0, 3]);
    expect(shuffledOrder(["1", "2", "All of the above", "4"], "", rng)).toEqual([1, 3, 2, 0]);
  });

  it("leaves the order alone when the wording points at letters", () => {
    expect(shuffledOrder(["1", "2", "Both (A) and (B)", "4"], "", rng)).toEqual([0, 1, 2, 3]);
    expect(shuffledOrder(plain, "So option (B) is right.", rng)).toEqual([0, 1, 2, 3]);
    expect(shuffledOrder(plain, "Hence (A) and (C) hold.", rng)).toEqual([0, 1, 2, 3]);
  });

  it("names the correct answer by where it was shown", () => {
    expect(shownAnswer("B", [1, 2, 3, 0])).toBe("A");
    expect(shownAnswer("A,C", [1, 2, 3, 0])).toBe("B,D");
    expect(shownAnswer("63", undefined)).toBe("63");
  });
});
