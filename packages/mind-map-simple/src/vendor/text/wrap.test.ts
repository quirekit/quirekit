import { describe, expect, it } from "vitest";
import { wrapSimpleText } from "./wrap";

/** @param line - Candidate. @returns Width with wide CJK, narrow Latin and thin punctuation. */
function width(line: string): number {
  let total = 0;
  for (const character of line) total += /[\u2e80-\uffff]/u.test(character) ? 16 : /[il.,:]/u.test(character) ? 3.5 : 8.25;
  return total;
}

/** @param text - Paragraph. @param limit - Maximum width. @returns The renderer's original per-character result. */
function scan(text: string, limit: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const character of text) {
    if (width(line + character) <= limit) line += character;
    else { lines.push(line); line = character; }
  }
  return line ? [...lines, line] : lines;
}

describe("topic text wrapping", () => {
  it("breaks exactly where a per-character scan breaks", () => {
    const alphabet = "管理员登录签署端→：illi.,WMQ abc《》";
    let seed = 7;
    for (let round = 0; round < 400; round++) {
      let text = "";
      for (let index = 0; index < round % 160; index++) { seed = (seed * 48271) % 2147483647; text += alphabet[seed % alphabet.length]; }
      const limit = 40 + round % 300;
      expect(wrapSimpleText(text, limit, width)).toEqual(scan(text, limit));
    }
  });

  it("measures a handful of candidates per line", () => {
    let measured = 0;
    const lines = wrapSimpleText("组织成员管理".repeat(50), 500, line => { measured++; return width(line); });
    expect(lines.length).toBe(10);
    expect(measured).toBeLessThan(lines.length * 5);
  });

  it("keeps one overwide character per line and never splits an emoji", () => {
    expect(wrapSimpleText("宽字", 10, width)).toEqual(["宽", "字"]);
    expect(wrapSimpleText("😀😀😀", 10, line => line.length * 5 + 1).join("|")).toBe("😀|😀|😀");
    expect(wrapSimpleText("", 10, width)).toEqual([]);
  });
});
