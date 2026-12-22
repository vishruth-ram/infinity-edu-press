import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Maths } from "./maths";

const html = (text: string) => renderToStaticMarkup(<Maths text={text} />);

describe("Maths", () => {
  it("draws inline fractions full size", () => {
    expect(html("$\\frac{1}{2}$")).toContain("displaystyle");
  });

  it("draws rows of a list as a table", () => {
    const out = html("Match:\nList-I | List-II\n(P) $|x|$ | (1) two\nThen choose.");
    expect(out.match(/<tr/g)).toHaveLength(2);
    expect(out.match(/<t[dh][ >]/g)).toHaveLength(4);
    expect(out).toContain("Match:");
    expect(out).toContain("Then choose.");
  });

  it("leaves a bar inside maths alone", () => {
    expect(html("$a | b$")).not.toContain("<table");
  });
});

describe("Maths tables on a phone", () => {
  it("uses small, tight cells so two columns fit", () => {
    expect(html("a | b")).toContain("text-sm");
  });
});

describe("two-list matching", () => {
  it("gives the second column a fair share and marks the list names as headings", () => {
    const out = html("List-I | List-II\n(P) one | (1) two");
    expect(out.match(/<th[ >]/g)).toHaveLength(2);
    expect(out).toContain("w-[40%]");
  });
});
