import { describe, expect, it } from "vitest";
import {
  canAccessLevel,
  canStartMock,
  clampSessionSize,
  istDay,
  questionsLeftToday,
} from "./entitlements";

describe("free plan limits", () => {
  it("gives free users 20 questions a day", () => {
    expect(questionsLeftToday("free", 0)).toBe(20);
    expect(questionsLeftToday("free", 20)).toBe(0);
    expect(questionsLeftToday("free", 25)).toBe(0);
  });

  it("gives paid users unlimited questions", () => {
    expect(questionsLeftToday("paid", 999)).toBe(Number.POSITIVE_INFINITY);
  });

  it("opens levels 1-2 for free users only", () => {
    expect(canAccessLevel("free", 2)).toBe(true);
    expect(canAccessLevel("free", 3)).toBe(false);
    expect(canAccessLevel("paid", 5)).toBe(true);
  });

  it("allows one mock a month for free users", () => {
    expect(canStartMock("free", 0)).toBe(true);
    expect(canStartMock("free", 1)).toBe(false);
    expect(canStartMock("paid", 50)).toBe(true);
  });
});

describe("istDay", () => {
  it("rolls over at IST midnight, not UTC midnight", () => {
    // 2026-12-14 18:20 UTC is 2026-12-14 23:50 IST
    expect(istDay(new Date("2026-12-14T18:20:00Z"))).toBe("2026-12-14");
    // 2026-12-14 18:40 UTC is 2026-12-15 00:10 IST
    expect(istDay(new Date("2026-12-14T18:40:00Z"))).toBe("2026-12-15");
  });
});

describe("clampSessionSize", () => {
  it("keeps the size between 1 and 50", () => {
    expect(clampSessionSize(0)).toBe(1);
    expect(clampSessionSize(12.7)).toBe(12);
    expect(clampSessionSize(500)).toBe(50);
  });
});
