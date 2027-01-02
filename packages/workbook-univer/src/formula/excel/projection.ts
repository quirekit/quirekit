import { scanWorkbookFormula } from "@quirekit/workbook";

// Univer normalizes REGEXTEST to REGEXMATCH during tokenization. Keep the
// Excel function distinct so the extension keeps its own error semantics.
export const regexTestName = "_QUIREKIT.REGEXTEST";

/** @param token - A possible unsigned number, including an optional exponent.
 * @returns The same literal with only its first fifteen significant digits retained. */
function truncate(token: string): string {
  const match = /^(\d+\.?\d*|\.\d+)([eE]\d*)?$/u.exec(token);
  if (!match) return token;
  let significant = 0;
  const mantissa = match[1]!.replace(/\d/gu, digit => {
    if (digit === "0" && !significant) return digit;
    return ++significant <= 15 ? digit : "0";
  });
  return mantissa + (match[2] ?? "");
}

/** @param source - Excel expression, or the interior of an array constant.
 * @returns Calculation-only spelling. Retain authored text, labels and quoted digits verbatim. */
export function projectExcelFormula(source: string): string {
  if (source.length < 11 || !/\d[\d.]{15}|REGEXTEST\s*\(/iu.test(source)) return source;
  let output = "";
  let start = 0;
  for (const token of scanWorkbookFormula(source)) {
    const { text } = token;
    let next = text;
    if (token.kind === "word" && /^(?:_xlfn\.)?REGEXTEST$/iu.test(text) && /^\s*\(/u.test(source.slice(token.end))) {
      next = regexTestName;
    } else if (text.length < 16) continue;
    else if (token.kind === "word" && source[token.end] !== "!") next = truncate(text);
    else if (text.startsWith("{") && text.endsWith("}") && !text.includes("{", 1)) {
      // Array constants cannot nest. Preserve invalid input for the parser.
      next = "{" + projectExcelFormula(text.slice(1, -1)) + "}";
    }
    if (next === text) continue;
    output += source.slice(start, token.start) + next;
    start = token.end;
  }
  return start ? output + source.slice(start) : source;
}
