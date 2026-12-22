import { XMLParser } from "fast-xml-parser";

// Turns Word's equation markup (OMML) into LaTeX.

export type XmlNode = Record<string, unknown>;

export class UnsupportedMath extends Error {}

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  parseTagValue: false,
  trimValues: false,
  maxNestedTags: 1000,
  // A chapter file holds thousands of &amp; and &lt; entities, more than the default cap.
  processEntities: { enabled: true, maxTotalExpansions: 1_000_000, maxExpandedLength: 10_000_000 },
});

export const parseXml = (xml: string): XmlNode[] => parser.parse(xml) as XmlNode[];

export const tagOf = (node: XmlNode): string => Object.keys(node).find((key) => key !== ":@") ?? "";

export const childrenOf = (node: XmlNode): XmlNode[] => {
  const value = node[tagOf(node)];
  return Array.isArray(value) ? (value as XmlNode[]) : [];
};

export const attributeOf = (node: XmlNode | undefined, name: string): string | undefined =>
  (node?.[":@"] as Record<string, string> | undefined)?.[`@_${name}`];

export const childOf = (node: XmlNode | undefined, tag: string): XmlNode | undefined =>
  node && childrenOf(node).find((child) => tagOf(child) === tag);

export const textOf = (node: XmlNode): string =>
  tagOf(node) === "#text" ? String(node["#text"]) : childrenOf(node).map(textOf).join("");

// Reads a setting such as <m:begChr m:val="["/> from an element's properties.
const setting = (node: XmlNode, properties: string, name: string): string | undefined =>
  attributeOf(childOf(childOf(node, properties), name), "m:val");

const FUNCTIONS = new Set("sin cos tan cot sec csc sinh cosh tanh coth log ln exp lim max min det gcd".split(" "));
const OPERATORS: Record<string, string> = {
  "∫": "\\int", "∬": "\\iint", "∭": "\\iiint", "∮": "\\oint",
  "∑": "\\sum", "∏": "\\prod", "⋃": "\\bigcup", "⋂": "\\bigcap",
};
const ACCENTS: Record<string, string> = {
  "\u0302": "\\hat", "\u20D7": "\\vec", "→": "\\vec", "\u0304": "\\bar", "\u0305": "\\overline", "‾": "\\overline", "¯": "\\overline",
  "\u0307": "\\dot", "\u0308": "\\ddot", "\u0303": "\\tilde",
};

// Symbols Word writes that the maths font has no shape for.
const tidy = (text: string): string =>
  text.replace(/′/g, "'").replace(/″/g, "''").replace(/‴/g, "'''").replace(/[\u200B\u2061-\u2064]/g, "").replace(/∣/g, "|").replace(/∥/g, "‖");

// Function names typed as ordinary letters, which would otherwise be drawn slanted.
const TYPED_NAMES = /Statement|is\/are|arcsin|arccos|arctan|arg|cosec|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|log|ln|exp|lim|max|min|det|adj|sgn/g;
const BUILT_IN = new Set("arcsin arccos arctan arg sinh cosh tanh sin cos tan cot sec csc log ln exp lim max min det".split(" "));
const upright = (latex: string): string =>
  latex.replace(TYPED_NAMES, (name: string, at: number) => {
    if (latex[at - 1] === "\\") return name;
    if (name === "Statement" || name === "is/are") return `\\text{${name}}`;
    if (!BUILT_IN.has(name)) return `\\operatorname{${name}}`;
    return /[A-Za-z]/.test(latex[at + name.length] ?? "") ? `\\${name} ` : `\\${name}`;
  });

const plainEscape = (text: string): string =>
  tidy(text).replace(/\\/g, "\\backslash ").replace(/[%#&{}_$]/g, "\\$&").replace(/→/g, "\\to ").replace(/~/g, "\\sim ").replace(/[\u00A0\u2000-\u200A]/g, "\\ ");

const escapeText = (text: string): string => upright(plainEscape(text));

// Words typed inside an equation keep their spaces only as text.
const hasWords = (text: string) =>
  (/\s/.test(text.trim()) && /(^|\s)[A-Za-z]{2,}(\s|$)/.test(text)) ||
  (/\s/.test(text) && /^(is|are|and|or|if|for|then|where)$/.test(text.trim()));
const asText = (text: string) =>
  `\\text{${tidy(text).replace(/\\/g, "\\textbackslash ").replace(/[%#&{}_$]/g, "\\$&")}}`;

const delimiter = (raw: string): string => {
  const char = tidy(raw);
  if (char === "") return ".";
  if (char === "{" || char === "}") return `\\${char}`;
  return char === "‖" ? "\\|" : char;
};

const runText = (run: XmlNode): string => childrenOf(run).filter((c) => tagOf(c) === "m:t").map(textOf).join("");
const isLetters = (node: XmlNode): boolean =>
  tagOf(node) === "m:r" && childOf(childOf(node, "m:rPr"), "m:nor") === undefined && !hasWords(runText(node));

const sequence = (nodes: XmlNode[]): string => {
  let latex = "";
  for (let i = 0; i < nodes.length; i += 1) {
    let part: string;
    if (isLetters(nodes[i])) {
      // Word often splits "sin" over several runs, so read neighbours as one.
      let text = runText(nodes[i]);
      while (i + 1 < nodes.length && isLetters(nodes[i + 1])) text += runText(nodes[(i += 1)]);
      part = escapeText(text);
    } else part = convert(nodes[i]);
    // "\pi" followed by "x" must not become "\pix".
    if (/\\[a-zA-Z]+$/.test(latex) && /^[a-zA-Z]/.test(part)) latex += " ";
    latex += part;
  }
  return latex;
};

const inside = (node: XmlNode, tag: string): string => {
  const child = childOf(node, tag);
  return child ? sequence(childrenOf(child)) : "";
};

const functionName = (latex: string): string => (FUNCTIONS.has(latex) ? `\\${latex}` : latex);

const convert = (node: XmlNode): string => {
  const tag = tagOf(node);
  const base = () => inside(node, "m:e");
  switch (tag) {
    case "m:r": {
      const text = runText(node);
      const plain = childOf(childOf(node, "m:rPr"), "m:nor") !== undefined;
      return plain || hasWords(text) ? asText(text) : escapeText(text);
    }
    case "m:sSup":
      return `${base()}^{${inside(node, "m:sup")}}`;
    case "m:sSub":
      return `${base()}_{${inside(node, "m:sub")}}`;
    case "m:sSubSup":
      return `${base()}_{${inside(node, "m:sub")}}^{${inside(node, "m:sup")}}`;
    case "m:sPre":
      return `{}_{${inside(node, "m:sub")}}^{${inside(node, "m:sup")}}${base()}`;
    case "m:f": {
      const [top, bottom] = [inside(node, "m:num"), inside(node, "m:den")];
      return setting(node, "m:fPr", "m:type") === "noBar" ? `{${top} \\atop ${bottom}}` : `\\frac{${top}}{${bottom}}`;
    }
    case "m:rad": {
      const degree = inside(node, "m:deg");
      return degree ? `\\sqrt[${degree}]{${base()}}` : `\\sqrt{${base()}}`;
    }
    case "m:nary": {
      const char = setting(node, "m:naryPr", "m:chr") ?? "∫";
      const operator = OPERATORS[char];
      if (!operator) throw new UnsupportedMath(`operator ${char}`);
      const [lower, upper] = [inside(node, "m:sub"), inside(node, "m:sup")];
      return `${operator}${lower && `_{${lower}}`}${upper && `^{${upper}}`}{${base()}}`;
    }
    case "m:d": {
      const open = delimiter(setting(node, "m:dPr", "m:begChr") ?? "(");
      const close = delimiter(setting(node, "m:dPr", "m:endChr") ?? ")");
      const separator = setting(node, "m:dPr", "m:sepChr") ?? "|";
      const parts = childrenOf(node).filter((c) => tagOf(c) === "m:e").map((c) => sequence(childrenOf(c)));
      return `\\left${open}${parts.join(`\\middle${delimiter(separator)}`)}\\right${close}`;
    }
    case "m:m": {
      const rows = childrenOf(node)
        .filter((c) => tagOf(c) === "m:mr")
        .map((row) => childrenOf(row).filter((c) => tagOf(c) === "m:e").map((c) => sequence(childrenOf(c))).join(" & "));
      return `\\begin{matrix}${rows.join(" \\\\ ")}\\end{matrix}`;
    }
    case "m:eqArr": {
      const rows = childrenOf(node).filter((c) => tagOf(c) === "m:e").map((c) => sequence(childrenOf(c)));
      return `\\begin{array}{l}${rows.join(" \\\\ ")}\\end{array}`;
    }
    case "m:func":
      return `${functionName(inside(node, "m:fName"))}{${base()}}`;
    case "m:limLow": {
      const name = functionName(base());
      const limit = inside(node, "m:lim");
      return name.startsWith("\\") ? `${name}_{${limit}}` : `\\underset{${limit}}{${name}}`;
    }
    case "m:limUpp":
      return `\\overset{${inside(node, "m:lim")}}{${base()}}`;
    case "m:acc": {
      const char = setting(node, "m:accPr", "m:chr") ?? "\u0302";
      const accent = ACCENTS[char];
      if (!accent) throw new UnsupportedMath(`accent ${char}`);
      return `${accent}{${base()}}`;
    }
    case "m:bar":
      return `${setting(node, "m:barPr", "m:pos") === "top" ? "\\overline" : "\\underline"}{${base()}}`;
    case "m:groupChr": {
      const char = setting(node, "m:groupChrPr", "m:chr") ?? "⏟";
      if (char === "⏟") return `\\underbrace{${base()}}`;
      if (char === "⏞") return `\\overbrace{${base()}}`;
      throw new UnsupportedMath(`group ${char}`);
    }
    case "m:box":
    case "m:borderBox":
      return base();
    case "m:oMath":
      return sequence(childrenOf(node));
    default:
      // Property blocks and Word formatting carry no maths. Tracked insertions wrap real content.
      if (tag.endsWith("Pr") || tag === "#text") return "";
      if (tag.startsWith("w:")) return tag === "w:del" ? "" : sequence(childrenOf(node));
      throw new UnsupportedMath(tag);
  }
};

export const ommlToLatex = (oMath: XmlNode): string => convert(oMath).trim();
