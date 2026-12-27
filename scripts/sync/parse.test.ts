import { describe, expect, it } from "vitest";
import { parseDocx } from "./parse";
import { makeDocx, math, para, run, table } from "./testing/make-docx";

const type = (name = "Single correct") => para(`Sub-topic | ${name}`);
const options = para("(A) one\t(B) two\t(C) three\t(D) four");
const key = (...pairs: [string, string][]) =>
  para("Answer Key", "Heading1") + table([["Ans", "Q"], ...pairs]);
const solution = (n: number, answer: string) => para(`Q${n}. Because.`) + para(`Answer: ${answer}`);

// One question numbered 1, with everything a test might want to override.
const single = (parts: { stem?: string; type?: string; options?: string; key?: string; solution?: string } = {}) =>
  makeDocx(
    para("Level 1", "Heading3") +
      type(parts.type) +
      (parts.stem ?? para("Q1. Pick one")) +
      (parts.options ?? options) +
      key(["1", parts.key ?? "A"]) +
      para("Solutions", "Heading1") +
      (parts.solution ?? solution(1, "A")),
  );

const reason = (bytes: Uint8Array) => parseDocx(bytes, "Algebra").skipped[0]?.reason;

describe("parseDocx", () => {
  const chapter = makeDocx(
    para("Algebra", "Heading1") +
      para("Level 1", "Heading3") +
      type() +
      para(run("Q1. Solve ") + math("x") + math("=1")) +
      options +
      type() +
      para("Q2. Pick two") +
      para("(A) a") + para("(B) b") + para("(C) c") + para("(D) d") +
      para("Level 2", "Heading3") +
      type("Numerical") +
      para("Q3. How many?") +
      key(["1", "B"], ["2", "(C) $$"], ["3", "63"]) +
      para("Solutions", "Heading1") +
      solution(1, "B") + solution(2, "C") + solution(3, "63"),
  );
  const parsed = parseDocx(chapter, "Algebra");

  it("reads levels, types, options and answers", () => {
    expect(parsed.skipped).toEqual([]);
    expect(parsed.keyCount).toBe(3);
    expect(parsed.questions.map((q) => [q.level, q.type, q.answer])).toEqual([
      [1, "single", "B"],
      [1, "single", "C"],
      [2, "numerical", "63"],
    ]);
    expect(parsed.questions[0]).toMatchObject({
      chapter: "Algebra",
      text: "Solve $x=1$",
      options: ["one", "two", "three", "four"],
      solution: "Because.",
    });
    expect(parsed.questions[1].options).toEqual(["a", "b", "c", "d"]);
    expect(parsed.questions[2].options).toBeNull();
  });

  it("gives the same ids for the same content", () => {
    expect(parseDocx(chapter, "Algebra").questions.map((q) => q.id)).toEqual(parsed.questions.map((q) => q.id));
    expect(parsed.questions[0].id).toMatch(/^[0-9a-f]{16}$/);
  });

  it("does not split an option at (A) inside an equation", () => {
    const bytes = single({ options: para(run("(A) f") + math("(B)") + run("\t(B) two\t(C) three\t(D) four")) });
    expect(parseDocx(bytes, "Algebra").questions[0].options).toEqual(["f$(B)$", "two", "three", "four"]);
  });

  it("keeps list items in the stem of a matching question", () => {
    const bytes = single({ stem: para("Q1. Match") + para("(A) left\t(B) right"), type: "Single correct (matching)" });
    const question = parseDocx(bytes, "Algebra").questions[0];
    expect(question.text).toBe("Match\n(A) left\t(B) right");
    expect(question.options).toEqual(["one", "two", "three", "four"]);
  });

  it("ignores an empty $$ left behind in an answer line", () => {
    const bytes = single({ solution: para("Q1. Because.") + para("Answer: (A) $$") });
    expect(parseDocx(bytes, "Algebra").questions[0]).toMatchObject({ answer: "A", solution: "Because." });
  });

  it("reads a multiple-correct answer", () => {
    const bytes = single({ type: "One or more correct", key: "A, C", solution: solution(1, "AC") });
    expect(parseDocx(bytes, "Algebra").questions[0]).toMatchObject({ type: "multiple", answer: "A,C" });
  });

  it("gives every question of a shared paragraph the paragraph, and keeps it out of other options", () => {
    const bytes = makeDocx(
      para("Level 1", "Heading3") +
        type() + para("Q1. First") + options +
        para("Paragraph for Questions 2 to 3") +
        para("A triangle has sides 3, 4, 5.") +
        type("Numerical") + para("Q2. Question: Its area?") +
        type("Numerical") + para("Q3. Its perimeter?") +
        type() + para("Q4. Unrelated") + options +
        key(["1", "A"], ["2", "6"], ["3", "12"], ["4", "B"]),
    );
    const [first, second, third, fourth] = parseDocx(bytes, "Algebra").questions;
    expect(first.options).toEqual(["one", "two", "three", "four"]);
    expect(second.text).toBe("A triangle has sides 3, 4, 5.\nIts area?");
    expect(third.text).toBe("A triangle has sides 3, 4, 5.\nIts perimeter?");
    expect(fourth.text).toBe("Unrelated");
  });

  it("uses the paragraph as the question when the numbered line is empty", () => {
    const bytes = makeDocx(
      para("Level 1", "Heading3") + para("Paragraph for Question 1") + para("Find k.") + type("Numerical") + para("Q1.") + key(["1", "5"]),
    );
    expect(parseDocx(bytes, "Algebra").questions[0]).toMatchObject({ text: "Find k.", answer: "5" });
  });

  it("skips a question with a shared paragraph whose range cannot be read", () => {
    const bytes = single({ stem: para("Q1. Why?") });
    const broken = makeDocx(
      para("Level 1", "Heading3") + para("Paragraph for the next two") + para("Context") + type() + para("Q1. Why?") + options + key(["1", "A"]),
    );
    expect(parseDocx(bytes, "Algebra").questions).toHaveLength(1);
    expect(reason(broken)).toBe("unreadable paragraph");
  });

  it("keeps a non-breaking hyphen, so a minus is not lost", () => {
    const bytes = single({ stem: para(run("Q1. x = ") + "<w:r><w:noBreakHyphen/></w:r>" + run("5")) });
    expect(parseDocx(bytes, "Algebra").questions[0].text).toBe("x = -5");
  });

  it("reads matching questions as their own type", () => {
    expect(parseDocx(single({ type: "Matching" }), "Algebra").questions[0].type).toBe("matching");
  });

  it.each([
    ["no question text", single({ stem: para("Q1.") })],
    ["broken equation", single({ stem: para(run("Q1. ") + math("x∖end{cases}")) })],
    ["answer mismatch", single({ solution: solution(1, "B") })],
    ["no answer", single({ key: "", solution: para("Q1. Because.") })],
    ["bad options", single({ options: para("(A) one\t(B) two") })],
    ["unsupported math", single({ stem: para(run("Q1. ") + "<m:oMath><m:phant/></m:oMath>") })],
    ["missing content", single({ stem: para("Q1. The table is missing in the source") })],
    ["has a picture", single({ stem: para(run("Q1. See") + "<w:r><w:drawing/></w:r>") })],
    ["literal dollar", single({ stem: para("Q1. It costs $5") })],
    ["bad latex", single({ stem: para(run("Q1. ") + math("\u2603^^")) })],
  ])("skips a question with %s", (expected, bytes) => {
    expect(reason(bytes)).toBe(expected);
  });
});

describe("answers as the real files write them", () => {
  const parsed = (parts: Parameters<typeof single>[0]) => parseDocx(single(parts), "Algebra").questions[0];

  it("trims a garbled typed value from the solution's answer line", () => {
    expect(parsed({ key: "D", solution: solution(1, "(D) ${1}{6}$") })).toMatchObject({ answer: "D", solution: "Because." });
    expect(reason(single({ key: "A", solution: solution(1, "(D) ${1}{6}$") }))).toBe("answer mismatch");
    expect(parsed({ solution: solution(1, "0.67 (exact $$)") })).toMatchObject({ solution: "Because." });
  });

  it("reads a letter followed by the value", () => {
    expect(parsed({ key: "B) 7", solution: solution(1, "B") })).toMatchObject({ answer: "B" });
    expect(parsed({ key: "C (I→R, II→Q)", solution: solution(1, "C") })).toMatchObject({ answer: "C" });
  });

  it("does not guess from a number in brackets", () => {
    expect(reason(single({ key: "(2) 1" }))).toBe("bad answer");
  });
});

describe("a bracketed letter followed by its value", () => {
  it("takes the letter", () => {
    const bytes = single({ key: "(D) ${1}{6}$", solution: solution(1, "(D) ${1}{6}$") });
    expect(parseDocx(bytes, "Algebra").questions[0]).toMatchObject({ answer: "D" });
  });

  it("does not choose between two letters", () => {
    expect(reason(single({ key: "(A) or (C)" }))).toBe("bad answer");
  });
});

describe("volume banks", () => {
  const block = (heading: string, n: number) => para(heading) + para(`Q${n}. Pick one`) + para("(A) a\t(B) b\t(C) c\t(D) d");
  const volume = makeDocx(
    para("JEE Main Question Bank, Vol 1", "Title") +
      para("Straight Lines", "Heading1") +
      para("Locus", "Heading2") +
      para("Level 1", "Heading3") +
      block("Locus | Single correct | Chapterwise Tests Main, Lines - Test 1", 1) +
      block("Locus | Single correct | AL KC04", 2) +
      para("Circles", "Heading1") +
      para("Level 2", "Heading3") +
      block("Tangents | Single correct", 3) +
      key(["1", "A"], ["2", "B"], ["3", "C"]),
  );

  it("reads each question's chapter from its heading and its source from the type line", () => {
    const parsed = parseDocx(volume, "JEE Main Vol 1", "JEE Main");
    expect(parsed.skipped).toEqual([]);
    expect(parsed.questions.map((q) => [q.chapter, q.level, q.source, q.options?.[3]])).toEqual([
      ["Straight Lines (JEE Main)", 1, "Chapterwise Tests Main, Lines - Test 1", "d"],
      ["Straight Lines (JEE Main)", 1, "AL KC04", "d"],
      ["Circles (JEE Main)", 2, undefined, "d"],
    ]);
  });
});

it("keeps each question's sub-topic name from its heading line", () => {
  const body =
    para("Level 1", "Heading2") +
    para("Bayes’ theorem | Numerical | AITS") +
    para("Q1. Find x.") +
    para("Answer Key", "Heading1") +
    table([["1", "5"]]);
  const [question] = parseDocx(makeDocx(body), "Volume", "JEE Main").questions;
  expect(question.subtopic).toBe("Bayes’ theorem");
  expect(question.source).toBe("AITS");
});
