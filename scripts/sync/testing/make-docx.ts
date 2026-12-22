import { strToU8, zipSync } from "fflate";

// Builds a tiny .docx for tests, so no real bank content is needed in the repository.
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export const run = (text: string) =>
  text
    .split("\t")
    .map((part) => `<w:r><w:t xml:space="preserve">${escape(part)}</w:t></w:r>`)
    .join("<w:r><w:tab/></w:r>");
export const math = (text: string) => `<m:oMath><m:r><m:t>${escape(text)}</m:t></m:r></m:oMath>`;
export const para = (content: string, style = "BodyText") =>
  `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${content.startsWith("<") ? content : run(content)}</w:p>`;
export const table = (rows: string[][]) =>
  `<w:tbl>${rows.map((cells) => `<w:tr>${cells.map((cell) => `<w:tc>${para(cell)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;

export const makeDocx = (body: string): Uint8Array =>
  zipSync({ "word/document.xml": strToU8(`<?xml version="1.0"?><w:document><w:body>${body}</w:body></w:document>`) });
