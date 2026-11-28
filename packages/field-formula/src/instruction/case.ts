import type { FieldNumberFormat } from "../types";

/** Numbering formats of the `\*` switch, by their exact Word spelling. */
const numberFormats: Readonly<Record<string, FieldNumberFormat>> = {
  Arabic: "arabic", ARABIC: "arabic", arabic: "arabic",
  ROMAN: "upper-roman", roman: "lower-roman", Roman: "upper-roman",
  ALPHABETIC: "upper-letter", alphabetic: "lower-letter", Alphabetic: "upper-letter",
  CHINESENUM3: "chinese", ChineseNum3: "chinese",
};

/**
 * Reads the numbering format a `\*` switch value names.
 *
 * @param value - Switch value, such as `ROMAN` or `alphabetic`.
 * @returns Numbering format, or undefined for text-case and unsupported values.
 */
export function readFieldNumberFormat(value: string | undefined): FieldNumberFormat | undefined {
  return value === undefined ? undefined : numberFormats[value];
}

/**
 * Writes a numbering format as its `\*` switch value.
 *
 * @param format - Numbering format.
 * @returns Word switch value.
 */
export function fieldNumberFormatSwitch(format: FieldNumberFormat): string {
  return { arabic: "ARABIC", "upper-roman": "ROMAN", "lower-roman": "roman", "upper-letter": "ALPHABETIC", "lower-letter": "alphabetic", chinese: "CHINESENUM3" }[format];
}

/**
 * Renders a positive integer in a numbering format; values outside a format's range fall back to Arabic digits.
 *
 * @param value - Number to render.
 * @param format - Numbering format.
 * @returns Display text.
 */
export function renderFieldNumber(value: number, format: FieldNumberFormat = "arabic"): string {
  const whole = Math.trunc(value);
  if (format === "arabic" || whole < 1) return String(whole);
  if (format === "upper-roman" || format === "lower-roman") {
    if (whole > 3999) return String(whole);
    const text = roman(whole);
    return format === "upper-roman" ? text : text.toLowerCase();
  }
  if (format === "chinese") return chinese(whole);
  // Word letters repeat after Z: 27 is AA, 53 is AAA.
  const letter = String.fromCharCode(65 + ((whole - 1) % 26)).repeat(Math.floor((whole - 1) / 26) + 1);
  return format === "upper-letter" ? letter : letter.toLowerCase();
}

/** @param value - 1..3999. @returns Upper-case Roman numeral. */
function roman(value: number): string {
  const table: ReadonlyArray<readonly [number, string]> = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let rest = value, text = "";
  for (const [size, glyph] of table) while (rest >= size) { text += glyph; rest -= size; }
  return text;
}

/** @param value - Positive integer. @returns Chinese numeral, with 一十 shortened to 十 at the start. */
function chinese(value: number): string {
  if (value >= 100000) return String(value);
  const digits = "零一二三四五六七八九", units = ["", "十", "百", "千", "万"];
  const chars = String(value).split("").map(Number);
  let text = "", zero = false;
  chars.forEach((digit, index) => {
    const unit = units[chars.length - 1 - index]!;
    if (digit === 0) { zero = true; return; }
    if (zero && text) text += "零";
    zero = false;
    text += digits[digit] + unit;
  });
  return text.startsWith("一十") ? text.slice(1) : text;
}

/** Text-case values of the `\*` switch. */
const textCases = ["Upper", "Lower", "Caps", "FirstCap"] as const;

/**
 * Applies a text-case `\*` switch, as Word does for text results.
 * @param text - Result text. @param value - Switch value; other values leave the text as it is.
 * @returns Cased text.
 */
export function applyFieldTextCase(text: string, value: string | undefined): string {
  if (!value || !(textCases as readonly string[]).includes(value)) return text;
  if (value === "Upper") return text.toUpperCase();
  if (value === "Lower") return text.toLowerCase();
  if (value === "Caps") return text.replace(/(^|\s)(\p{Ll})/gu, (_, space: string, letter: string) => space + letter.toUpperCase());
  return text.replace(/^(\s*)(\p{Ll})/u, (_, space: string, letter: string) => space + letter.toUpperCase());
}
