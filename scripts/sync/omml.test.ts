import { describe, expect, it } from "vitest";
import { ommlToLatex, parseXml, UnsupportedMath } from "./omml";

const latex = (inner: string) => ommlToLatex(parseXml(`<m:oMath>${inner}</m:oMath>`)[0]);
const r = (text: string) => `<m:r><m:t>${text}</m:t></m:r>`;
const e = (text: string) => `<m:e>${r(text)}</m:e>`;
const sub = (text: string) => `<m:sub>${r(text)}</m:sub>`;
const sup = (text: string) => `<m:sup>${r(text)}</m:sup>`;
const chr = (tag: string, value: string) => `<m:${tag} m:val="${value}"/>`;

describe("ommlToLatex", () => {
  it.each([
    ["power", `<m:sSup>${e("x")}${sup("3")}</m:sSup>`, "x^{3}"],
    ["index", `<m:sSub>${e("x")}${sub("1")}</m:sSub>`, "x_{1}"],
    ["index and power", `<m:sSubSup>${e("x")}${sub("1")}${sup("2")}</m:sSubSup>`, "x_{1}^{2}"],
    ["fraction", `<m:f><m:num>${r("1")}</m:num><m:den>${r("2")}</m:den></m:f>`, "\\frac{1}{2}"],
    ["square root", `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/>${e("x")}</m:rad>`, "\\sqrt{x}"],
    ["cube root", `<m:rad><m:deg>${r("3")}</m:deg>${e("x")}</m:rad>`, "\\sqrt[3]{x}"],
    ["brackets", `<m:d>${e("1,1")}</m:d>`, "\\left(1,1\\right)"],
    [
      "half-open interval",
      `<m:d><m:dPr>${chr("begChr", "[")}${chr("endChr", ")")}</m:dPr>${e("1")}</m:d>`,
      "\\left[1\\right)",
    ],
    [
      "integral",
      `<m:nary><m:naryPr>${chr("chr", "∫")}</m:naryPr>${sub("0")}${sup("1")}${e("x")}</m:nary>`,
      "\\int_{0}^{1}{x}",
    ],
    [
      "matrix",
      `<m:m><m:mr>${e("a")}${e("b")}</m:mr><m:mr>${e("c")}${e("d")}</m:mr></m:m>`,
      "\\begin{matrix}a & b \\\\ c & d\\end{matrix}",
    ],
    ["function", `<m:func><m:fName>${r("sin")}</m:fName>${e("x")}</m:func>`, "\\sin{x}"],
    ["limit", `<m:limLow>${e("lim")}<m:lim>${r("x→0")}</m:lim></m:limLow>`, "\\lim_{x\\to 0}"],
    ["special characters", r("5%{a}"), "5\\%\\{a\\}"],
    ["primes and odd spaces", r("f″\u2009x\u2061y‴"), "f''\\ xy'''"],
    ["determinant bars", `<m:d><m:dPr>${chr("begChr", "∣")}${chr("endChr", "∣")}</m:dPr>${e("A")}</m:d>`, "\\left|A\\right|"],
    ["run of words", r("x is rational"), "\\text{x is rational}"],
    ["plain text run", `<m:r><m:rPr><m:nor/></m:rPr><m:t>if</m:t></m:r>`, "\\text{if}"],
    ["negation tilde", r("~p"), "\\sim p"],
    ["empty equation", "", ""],
  ])("converts a %s", (_name, xml, expected) => {
    expect(latex(xml)).toBe(expected);
  });

  it("refuses an equation part it does not know", () => {
    expect(() => latex(`<m:phant>${e("x")}</m:phant>`)).toThrow(UnsupportedMath);
  });
});

describe("conjugate bars", () => {
  it("reads either overline character as a line over the letter", () => {
    for (const char of ["‾", "¯"]) {
      expect(latex(`<m:acc><m:accPr><m:chr m:val="${char}"/></m:accPr><m:e><m:r><m:t>z</m:t></m:r></m:e></m:acc>`)).toBe("\\overline{z}");
    }
  });
});

describe("function names and words typed as letters", () => {
  const typed = (text: string) => latex(`<m:r><m:t xml:space="preserve">${text}</m:t></m:r>`);

  it("sets function names upright", () => {
    expect(typed("sinx+cos2x")).toBe("\\sin x+\\cos2x");
    expect(typed("lnx")).toBe("\\ln x");
    expect(typed("cosecθ")).toBe("\\operatorname{cosec}θ");
    expect(typed("adjA")).toBe("\\operatorname{adj}A");
    expect(typed("xsin")).toBe("x\\sin");
  });

  it("keeps a lone English word as a word", () => {
    expect(typed(" is ")).toBe("\\text{ is }");
    expect(typed("is")).toBe("is");
  });
});

describe("names Word has split or missed", () => {
  const piece = (text: string) => `<m:r><m:t xml:space="preserve">${text}</m:t></m:r>`;

  it("joins neighbouring pieces before looking for function names", () => {
    expect(latex(piece("ad") + piece("j(A)+s") + piece("in(x)"))).toBe("\\operatorname{adj}(A)+\\sin(x)");
    expect(latex(piece("arg(z)"))).toBe("\\arg(z)");
  });

  it("sets 'is/are' and 'Statement' as words", () => {
    expect(latex(piece("is/are"))).toBe("\\text{is/are}");
    expect(latex(piece("Statement−1"))).toBe("\\text{Statement}−1");
  });
});
