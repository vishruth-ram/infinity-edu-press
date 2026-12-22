import katex from "katex";
import "katex/dist/katex.min.css";
import type { ReactNode } from "react";

const MATHS = /(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g;

const draw = (part: string, key: number): ReactNode => {
  if (!part.startsWith("$")) return <span key={key}>{part}</span>;
  const display = part.startsWith("$$");
  // Inline maths is drawn full size too, as Word shows it, so fractions stay readable.
  const latex = display ? part.slice(2, -2) : `\\displaystyle ${part.slice(1, -1)}`;
  return <span key={key} dangerouslySetInnerHTML={{ __html: katex.renderToString(latex, { displayMode: display, throwOnError: false }) }} />;
};

// The cells of one line of a list or table: split at " | ", but never inside maths.
const cellsOf = (line: string): string[][] => {
  const cells: string[][] = [[]];
  line.split(MATHS).forEach((part) => {
    if (part.startsWith("$")) return cells.at(-1)!.push(part);
    part.split(" | ").forEach((text, i) => {
      if (i > 0) cells.push([]);
      if (text) cells.at(-1)!.push(text);
    });
  });
  return cells;
};

// "List-I | List-II" and "Column I | Column II" name the lists.
const isHeading = (row: string[][]) => row.every((cell) => /^(List|Column)[\s−-]*[IVX\d]+$/i.test(cell.join("").trim()));

// Renders text with $...$ (inline) and $$...$$ (display) maths. Rows written as
// "left | right" are drawn as a table.
export const Maths = ({ text }: { text: string }) => {
  const blocks: ({ text: string[] } | { rows: string[][][] })[] = [];
  for (const line of text.split("\n")) {
    const cells = cellsOf(line);
    const last = blocks.at(-1);
    if (cells.length > 1) {
      if (last && "rows" in last) last.rows.push(cells);
      else blocks.push({ rows: [cells] });
    } else if (last && "text" in last) last.text.push(line);
    else blocks.push({ text: [line] });
  }

  return (
    <span>
      {blocks.map((block, b) =>
        "text" in block ? (
          <span key={b}>{block.text.join("\n").split(MATHS).map(draw)}</span>
        ) : (
          <span key={b} className="my-2 block overflow-x-auto whitespace-normal">
            <table className="w-full border-collapse text-left text-sm">
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => {
                      const Cell = isHeading(row) ? "th" : "td";
                      return (
                        // Without a set width the second list gets squeezed to a sliver.
                        <Cell key={c} className={`border border-line px-1.5 py-1.5 align-top ${row.length === 2 && c === 1 ? "w-[40%]" : ""}`}>
                          {cell.map(draw)}
                        </Cell>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </span>
        ),
      )}
    </span>
  );
};
