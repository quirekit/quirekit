import type { WordNumberingFormat, WordNumberingLevel } from "../types";

/** Marker pattern of one level, as a custom list style writes it. */
export interface WordListAiPattern {
  /** Marker family. */
  readonly kind: "bullet" | "number";
  /** Counter format of the level's own counter. */
  readonly format: WordNumberingFormat;
  /** Level text with absolute placeholders, such as "%1.%2." for a second level. */
  readonly text: string;
}

/** Sample counter of each format a pattern can name, as the first marker of a list shows it. */
const samples: readonly (readonly [WordNumberingFormat, RegExp, string])[] = [
  ["decimalEnclosedCircleChinese", /^[①-⑳]$/u, "①"],
  ["decimal", /^[0-9]+$/u, "1"],
  ["chineseCounting", /^[一二三四五六七八九十]+$/u, "一"],
  ["ideographTraditional", /^[甲乙丙丁戊己庚辛壬癸]$/u, "甲"],
  ["lowerRoman", /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)$/u, "i"],
  ["upperRoman", /^(?:I|II|III|IV|V|VI|VII|VIII|IX|X)$/u, "I"],
  ["lowerLetter", /^[a-z]$/u, "a"],
  ["upperLetter", /^[A-Z]$/u, "A"]
];

/** Runs that can be counters: digits, Chinese numerals, heavenly stems, Latin letters and circled numbers. */
const counterRun = /[0-9]+|[一二三四五六七八九十]+|[甲乙丙丁戊己庚辛壬癸]|[A-Za-z]+|[①-⑳]/gu;

/**
 * Reads a marker pattern written as the first marker it produces, such as "1.1." for a second level or "第一章".
 * Counters map to the deepest levels: the last is the level's own, the ones before it its parents'.
 * @param pattern - First marker of the level.
 * @param level - Zero-based level the pattern is for.
 * @returns The level's format and text, or undefined when the pattern names no usable counter.
 */
export function parseWordListAiPattern(pattern: string, level: number): WordListAiPattern | undefined {
  const runs = [...pattern.matchAll(counterRun)].filter(match => formatOf(match[0]) !== undefined);
  if (runs.length === 0) {
    // A single symbol without a counter is a bullet.
    return [...pattern.trim()].length === 1 ? { kind: "bullet", format: "bullet", text: pattern.trim() } : undefined;
  }
  if (runs.length > level + 1) return undefined;
  let text = "";
  let cursor = 0;
  runs.forEach((run, index) => {
    text += pattern.slice(cursor, run.index) + `%${level + 2 - runs.length + index}`;
    cursor = run.index + run[0].length;
  });
  text += pattern.slice(cursor);
  return { kind: "number", format: formatOf(runs.at(-1)![0])!, text };
}

/**
 * Writes the first marker a level produces, the inverse of {@link parseWordListAiPattern}. Parent counters show as "1".
 * @param level - Effective numbering level.
 * @returns Pattern such as "1.1." or "第一章", or undefined for a format no sample names.
 */
export function writeWordListAiPattern(level: WordNumberingLevel): string | undefined {
  if (level.format === "bullet") return [...level.text].length === 1 ? level.text : undefined;
  const own = samples.find(([format]) => format === level.format)?.[2];
  if (own === undefined) return undefined;
  return level.text.replace(/%([1-9])/gu, (_match, digit: string) => Number(digit) === level.level + 1 ? own : "1");
}

/** @param run - Candidate counter text. @returns Its format, or undefined when it is not a counter. */
function formatOf(run: string): WordNumberingFormat | undefined {
  return samples.find(([, test]) => test.test(run))?.[0];
}
