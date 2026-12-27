import { createHash } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";
import katex from "katex";
import type { Question } from "../../shared/types";
import { attributeOf, childOf, childrenOf, ommlToLatex, parseXml, tagOf, textOf, UnsupportedMath, type XmlNode } from "./omml";

// Reads one chapter file ("Topic-wise" layout) into questions. A question that cannot be
// read correctly is skipped with a reason, never guessed at.

export type Skipped = { n: number; reason: string };
export type Parsed = { questions: Question[]; keyCount: number; skipped: Skipped[] };

// One paragraph. Equations are held aside behind "\x00<n>\x00" so that brackets inside
// them are never mistaken for option markers.
type Line = { text: string; style: string; problem?: string };

type Equation = { latex: string; display: boolean };

const readLine = (paragraph: XmlNode, equations: Equation[]): Line => {
  let text = "";
  let problem: string | undefined;
  let pending: Equation | null = null; // neighbouring equations are merged into one

  const flush = () => {
    if (pending?.latex) text += `\x00${equations.push(pending) - 1}\x00`;
    pending = null;
  };
  const addText = (raw: string) => {
    const value = raw.replace(/(^|\s)\$\$(?=\s|$)/g, "$1"); // an empty equation typed as text
    if (value.includes("$")) problem ??= "literal dollar";
    flush();
    text += value;
  };
  const addMath = (latex: string, display: boolean) => {
    if (latex.includes("\\$")) problem ??= "literal dollar";
    if (/∖(end|begin)/.test(latex)) problem ??= "broken equation";
    if (!pending) pending = { latex, display };
    else pending.latex += /\\[a-zA-Z]+$/.test(pending.latex) && /^[a-zA-Z]/.test(latex) ? ` ${latex}` : latex;
  };

  const walk = (node: XmlNode, display: boolean) => {
    const tag = tagOf(node);
    if (tag === "m:oMath") {
      try {
        addMath(ommlToLatex(node), display);
      } catch (error) {
        if (!(error instanceof UnsupportedMath)) throw error;
        problem ??= "unsupported math";
      }
    } else if (tag === "w:r") {
      const align = attributeOf(childOf(childOf(node, "w:rPr"), "w:vertAlign"), "w:val");
      for (const child of childrenOf(node)) {
        const kind = tagOf(child);
        if (kind === "w:t") {
          const value = textOf(child);
          if (align === "superscript") addMath(`^{${value}}`, false);
          else if (align === "subscript") addMath(`_{${value}}`, false);
          else addText(value);
        } else if (kind === "w:tab") addText("\t");
        else if (kind === "w:br") addText("\n");
        else if (kind === "w:noBreakHyphen") addText("-");
        else if (kind === "w:sym") problem ??= "unsupported symbol";
        else if (["w:drawing", "w:pict", "w:object", "mc:AlternateContent"].includes(kind)) problem ??= "has a picture";
      }
    } else if (tag !== "w:pPr" && tag !== "w:del") {
      for (const child of childrenOf(node)) walk(child, display || tag === "m:oMathPara");
    }
  };

  walk(paragraph, false);
  flush();
  const style = attributeOf(childOf(childOf(paragraph, "w:pPr"), "w:pStyle"), "w:val") ?? "";
  return { text: text.trim(), style, problem };
};

type Block = { line: Line } | { rows: Line[][] };

const readBlocks = (bytes: Uint8Array, equations: Equation[]): Block[] => {
  const file = unzipSync(bytes)["word/document.xml"];
  if (!file) throw new Error("not a Word document");
  const document = parseXml(strFromU8(file)).find((node) => tagOf(node) === "w:document");
  const body = childOf(document, "w:body");
  if (!body) throw new Error("not a Word document");

  const paragraphsIn = (node: XmlNode): XmlNode[] =>
    tagOf(node) === "w:p" ? [node] : childrenOf(node).flatMap(paragraphsIn);
  const cellLine = (cell: XmlNode): Line => {
    const lines = paragraphsIn(cell).map((p) => readLine(p, equations));
    return { text: lines.map((l) => l.text).join(" ").trim(), style: "", problem: lines.find((l) => l.problem)?.problem };
  };

  return childrenOf(body).flatMap((node): Block[] => {
    if (tagOf(node) === "w:p") return [{ line: readLine(node, equations) }];
    if (tagOf(node) !== "w:tbl") return [];
    const rows = childrenOf(node)
      .filter((row) => tagOf(row) === "w:tr")
      .map((row) => childrenOf(row).filter((cell) => tagOf(cell) === "w:tc").map(cellLine));
    return [{ rows }];
  });
};

type Draft = {
  n: number;
  chapter: string;
  source: string;
  subtopic: string;
  level: number | null;
  typeName: string;
  context: Line[];
  lines: Line[];
};
// A paragraph shared by questions "from" to "to".
type Passage = { from: number; to: number; lines: Line[] };

// "Sub-topic | Single correct", with "| source" added in the volume banks.
const TYPE_LINE = /\|\s*((?:single|numerical|integer|one or more|multiple|matching|matrix|paragraph|comprehension)[^|]*?)\s*(?:\|\s*([^|]+?)\s*)?$/i;
const QUESTION_START = /^Q\.?\s*(\d+)\s*[.):]\s*/;
const ANSWER_LINE = /^Answer\s*:\s*(.+)$/i;
const PASSAGE_START = /^Paragraph for\b/i;
const PASSAGE_RANGE = /^Paragraph for Questions?\s+(?:Nos?\.?\s*)?(\d+)(?:\s*(?:to|and|&|–|-)\s*(\d+))?\s*[:.]?\s*/i;

const typeOf = (name: string): Question["type"] => {
  if (/numerical|integer/i.test(name)) return "numerical";
  if (/more|multiple/i.test(name)) return "multiple";
  return /match|matrix/i.test(name) ? "matching" : "single";
};

// Splits "stem (A) .. (B) .. (C) .. (D) .." at the last set of markers, so that lists
// labelled (A), (B) inside the question stay in the stem. A marker must start a line or
// follow a tab or wide gap, so "both (A) and (B)" is not one.
const splitOptions = (body: string): { stem: string; options: string[] } | null => {
  const markers = (letter: string) =>
    [...body.matchAll(new RegExp(`(^|\\n|\\t|\\s{2,})\\(${letter}\\)`, "g"))].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
    }));
  const first = markers("A").at(-1);
  if (!first) return null;
  const cuts = [first];
  for (const letter of ["B", "C", "D"]) {
    const next = markers(letter).find((m) => m.start >= cuts.at(-1)!.end);
    if (!next) return null;
    cuts.push(next);
  }
  const options = cuts.map((cut, i) => body.slice(cut.end, cuts[i + 1]?.start).trim());
  return options.every(Boolean) ? { stem: body.slice(0, first.start).trim(), options } : null;
};

const normalizeAnswer = (raw: string, type: Question["type"]): string | null => {
  const bare = raw.replace(/\$/g, "").trim();
  if (type === "numerical") {
    const value = bare.replace(/[{}\s]/g, "").replace(/^\((.*)\)$/, "$1").replace(/−/g, "-");
    return /^-?\d+(\.\d+)?$/.test(value) ? value : null;
  }
  // "B) 7" or "C (I→R, ...)": the letter comes first and the rest repeats the option.
  const lead = type === "multiple" || /.\([A-D]\)/.test(bare) ? null : bare.match(/^(?:\(([A-D])\)\s+|([A-D])(?:\)\s*|\s+(?=\()))/);
  const letters = (lead ? (lead[1] ?? lead[2]) : bare).replace(/and|[()\s,&{}\\]/g, "");
  if (!/^[A-D]+$/.test(letters)) return null;
  const unique = [...new Set(letters)].sort();
  if (type !== "multiple" && unique.length !== 1) return null;
  return unique.join(",");
};

// A solution's "Answer:" line only repeats the key, and the app never shows it. Where its
// typed value is garbled, keep just the letter so it can still be checked against the key.
const trimAnswerLine = (line: Line): Line => {
  if (line.problem !== "literal dollar" || !ANSWER_LINE.test(line.text)) return line;
  const letter = line.text.match(/^Answer\s*:\s*\(([A-D])\)/i)?.[1];
  return { text: letter ? `Answer: (${letter})` : "", style: line.style, problem: undefined };
};

// A volume bank holds many chapters: pass its exam, and each question's chapter comes from
// the heading above it.
export const parseDocx = (bytes: Uint8Array, name: string, exam?: string): Parsed => {
  const equations: Equation[] = [];
  const restore = (text: string): string =>
    text.replace(/\x00(\d+)\x00/g, (_, i) => {
      const { latex, display } = equations[Number(i)];
      return display ? `$$${latex}$$` : `$${latex}$`;
    });

  const drafts: Draft[] = [];
  const solutions = new Map<number, Line[]>();
  const key = new Map<number, string>();
  let section: "questions" | "key" | "solutions" = "questions";
  let level: number | null = null;
  let typeName = "";
  let source = "";
  let subtopic = "";
  let chapter = name;
  let preamble: Line[] = [];
  let current: Draft | null = null;
  let solution: Line[] | null = null;
  const passages: Passage[] = [];
  let passage: Passage | null = null; // the shared paragraph being read
  let lostPassage = false; // a shared paragraph whose questions are unknown

  for (const block of readBlocks(bytes, equations)) {
    if ("rows" in block) {
      if (section === "key") {
        for (const row of block.rows) {
          for (let i = 0; i + 1 < row.length; i += 2) {
            const n = Number(row[i].text);
            if (Number.isInteger(n) && n > 0) key.set(n, restore(row[i + 1].text));
          }
        }
        continue;
      }
      const lines = block.rows.map((row) => ({
        text: row.map((cell) => cell.text).join(" | "),
        style: "",
        problem: row.find((cell) => cell.problem)?.problem,
      }));
      if (section === "solutions") solution?.push(...lines);
      else (passage ? passage.lines : current ? current.lines : preamble).push(...lines);
      continue;
    }

    const { line } = block;
    const isHeading = /^Heading/i.test(line.style);
    if (/^Answer Key$/i.test(line.text)) section = "key";
    else if (/^Solutions$/i.test(line.text)) section = "solutions";
    else if (section === "solutions") {
      const start = line.text.match(QUESTION_START);
      if (start) {
        solution = [{ ...line, text: line.text.slice(start[0].length) }];
        solutions.set(Number(start[1]), solution);
      } else if (isHeading) solution = null;
      else if (line.text || line.problem) solution?.push(line);
    } else if (section === "questions") {
      const levelMatch = line.text.match(/^Level\s+(\d+)$/i);
      const typeMatch = line.text.match(TYPE_LINE);
      const start = line.text.match(QUESTION_START);
      if (levelMatch || isHeading || typeMatch) {
        if (levelMatch) level = Number(levelMatch[1]);
        if (levelMatch || isHeading) lostPassage = false;
        if (typeMatch) {
          typeName = typeMatch[1];
          subtopic = line.text.slice(0, typeMatch.index).trim();
          source = typeMatch[2] ?? "";
        }
        if (exam && /^Heading1$/i.test(line.style) && line.text) chapter = `${line.text} (${exam})`;
        current = null;
        passage = null;
        preamble = [];
      } else if (PASSAGE_START.test(line.text)) {
        current = null;
        preamble = [];
        const range = line.text.match(PASSAGE_RANGE);
        if (!range) lostPassage = true;
        else {
          const rest = line.text.slice(range[0].length);
          passage = { from: Number(range[1]), to: Number(range[2] ?? range[1]), lines: rest ? [{ ...line, text: rest }] : [] };
          passages.push(passage);
        }
      } else if (start) {
        const n = Number(start[1]);
        const first = { ...line, text: line.text.slice(start[0].length).replace(/^Question\s*:\s*/i, "") };
        const context = passages.find((p) => n >= p.from && n <= p.to)?.lines ?? [];
        current = { n, chapter, source, subtopic, level, typeName, context, lines: [...preamble, first] };
        if (lostPassage) first.problem ??= "unreadable paragraph";
        passage = null;
        preamble = [];
        drafts.push(current);
      } else if (line.text || line.problem) (passage ? passage.lines : current ? current.lines : preamble).push(line);
    }
  }

  const questions: Question[] = [];
  const skipped: Skipped[] = [];
  const count = new Map<number, number>();
  for (const draft of drafts) count.set(draft.n, (count.get(draft.n) ?? 0) + 1);

  for (const draft of drafts) {
    const skip = (reason: string) => skipped.push({ n: draft.n, reason });
    const solutionLines = (solutions.get(draft.n) ?? []).map(trimAnswerLine);
    const problem = [...draft.context, ...draft.lines, ...solutionLines].find((l) => l.problem)?.problem;
    if (problem) { skip(problem); continue; }
    if (count.get(draft.n)! > 1) { skip("duplicate number"); continue; }
    if (draft.level === null) { skip("no level"); continue; }

    const type = typeOf(draft.typeName);
    let body = draft.lines.map((l) => l.text).filter(Boolean).join("\n");
    let options: string[] | null = null;
    if (type !== "numerical") {
      const split = splitOptions(body);
      if (!split) { skip("bad options"); continue; }
      body = split.stem;
      options = split.options.map(restore);
    }

    const stated = solutionLines.map((l) => restore(l.text).match(ANSWER_LINE)?.[1]).filter(Boolean).at(-1);
    const fromKey = key.get(draft.n);
    const raw = fromKey?.trim() ? fromKey : stated;
    if (!raw) { skip("no answer"); continue; }
    const answer = normalizeAnswer(raw, type);
    if (answer === null) { skip("bad answer"); continue; }
    if (stated && normalizeAnswer(stated, type) !== answer) { skip("answer mismatch"); continue; }

    // With a shared paragraph, the numbered line is often empty: the paragraph asks the question.
    const text = restore([...draft.context.map((l) => l.text), body].filter(Boolean).join("\n"));
    if (!text) { skip("no question text"); continue; }
    const explanation = solutionLines
      .map((l) => restore(l.text))
      .filter((t) => t && !ANSWER_LINE.test(t))
      .join("\n");
    const everything = [text, ...(options ?? []), explanation].join("\n");
    if (/missing (in|from) the (source|original)|\[[^\]]*(figure|diagram|table) missing/i.test(everything)) {
      skip("missing content");
      continue;
    }
    if (!rendersAll(equations, [...draft.context, ...draft.lines, ...solutionLines])) { skip("bad latex"); continue; }

    const { chapter, source } = draft;
    const subtopic = restore(draft.subtopic);
    const id = createHash("sha256")
      .update(JSON.stringify([chapter, type, draft.level, text, options, answer, explanation]))
      .digest("hex")
      .slice(0, 16);
    questions.push({ id, volume: "Drive", chapter, level: draft.level, type, text, options, answer, solution: explanation, flags: [], ...(source ? { source } : {}), ...(subtopic ? { subtopic } : {}) });
  }

  return { questions, keyCount: Math.max(key.size, count.size), skipped };
};

// Every equation the question uses must be something the website can draw.
const rendersAll = (equations: Equation[], lines: Line[]): boolean =>
  lines
    .flatMap((l) => [...l.text.matchAll(/\x00(\d+)\x00/g)].map((m) => equations[Number(m[1])]))
    .every(({ latex, display }) => {
      try {
        katex.renderToString(latex, { throwOnError: true, strict: "ignore", displayMode: display });
        return true;
      } catch {
        return false;
      }
    });
