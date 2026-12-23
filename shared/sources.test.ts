import { describe, expect, it } from "vitest";
import { sourceGroup } from "./sources";

describe("sourceGroup", () => {
  it.each([
    ["Chapterwise Tests Main, Lines - Test 1", "Chapterwise tests"],
    ["RA Exclusive JEE Main bank: Limits, Set-2", "RA Exclusive bank"],
    ["SRGBT Enthusiast Block-7 (RA JEE Exclusive)", "Enthusiast"],
    ["Enthusiast/Leader 2024-25 Score-I JEE Main 15 Jan", "Enthusiast"],
    ["Enth STAR SCORE-I PT-1", "Enthusiast"],
    ["Leader 2026 Review Test 01 P1", "Leader"],
    ["FST SPCL GTM-07", "Full syllabus tests"],
    ["GTA-20 Paper 1 (JEE Advanced)", "Full syllabus tests"],
    ["SC GTA-30 P2", "Full syllabus tests"],
    ["AITS 2024-25 FT-VIII P1", "Full syllabus tests"],
    ["FJMM23CRT1", "FJ series"],
    ["FJ23FT10 P2", "FJ series"],
    ["INC SR STAR CO-SC CUT-05 (26-04-26)", "Star and Super batch tests"],
    ["Super60 CTA-05 (17-08-25)", "Star and Super batch tests"],
    ["STAR PRE SCORE PT2 P1", "Star and Super batch tests"],
    ["AL KC04", "Other tests"],
    [undefined, "Other tests"],
  ])("puts %s under %s", (source, group) => {
    expect(sourceGroup(source)).toBe(group);
  });
});
