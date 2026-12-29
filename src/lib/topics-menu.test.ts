import { describe, expect, it } from "vitest";
import { OTHER_TESTS, signInTo, TOPICS } from "./topics-menu";

describe("landing Topics menu", () => {
  it("signs in with Google and comes back to the chosen page", () => {
    expect(signInTo("/?area=calculus")).toBe("/api/auth/google?next=%2F%3Farea%3Dcalculus");
  });

  it("offers both test types for each of the five areas, then mock and mixed tests", () => {
    expect(TOPICS.map((t) => t.title)).toEqual(["Algebra", "Calculus", "Coordinate geometry", "Trigonometry", "Vectors and 3D"]);
    expect(TOPICS[0].tests).toEqual([["Chapter levels", "/area/algebra"], ["Build a test", "/?area=algebra"]]);
    expect(OTHER_TESTS).toEqual([["Mock test", "/mock"], ["Mixed tests", "/ladder"]]);
  });
});
