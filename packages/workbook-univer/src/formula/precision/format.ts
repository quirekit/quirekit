import { numfmt } from "@univerjs/core";

const token = numfmt.tokenTypes;
const digits = new Set<string>([token.ZERO, token.HASH, token.QMARK]);
const numeric = new Set<string>([...digits, token.DIGIT, token.POINT, token.EXP, token.SLASH,
  token.SPACE, token.GROUP, token.SCALE, token.PERCENT]);
const numericOutput = { locale: "en-US", skipChar: "", fillChar: "" } as const;
const sectionMarker = "\uFDD0";

/** @param value - The original signed number. @returns Its value at the selected display precision. */
type Rounding = (value: number) => number;
const rules = new Map<string, Rounding | undefined>();

/** @param value - Authored or calculated number. @param pattern - Effective base number format.
 * @returns The displayed numeric precision in workbook units. */
export function roundUniverDisplayedNumber(value: number, pattern: string | undefined): number {
  if (!pattern || /^general$/iu.test(pattern) || !Number.isFinite(value) || value === 0) return value;
  if (!rules.has(pattern)) {
    if (rules.size >= 512) rules.clear();
    rules.set(pattern, compileRounding(pattern));
  }
  const rounded = rules.get(pattern)?.(value);
  return rounded !== undefined && Number.isFinite(rounded) ? rounded || 0 : value;
}

/** @param pattern - Authored format, potentially containing conditional sections. @returns Its reusable rounding rule. */
function compileRounding(pattern: string): Rounding | undefined {
  if (!numfmt.isValidFormat(pattern)) return;
  const sections: ReturnType<typeof numfmt.tokenize>[] = [[]];
  for (const part of numfmt.tokenize(pattern)) {
    if (part.type === token.BREAK) sections.push([]);
    else sections[sections.length - 1]!.push(part);
  }
  const rounding = sections.map(compileSection);
  if (!rounding.some(Boolean)) return;
  if (sections.length === 1 && !sections[0]!.some(part => part.type === token.CONDITION)) return rounding[0];
  // Let the same formatter as the grid choose the active section. Markers are quoted so
  // colors, signs, condition order and semicolons inside literals keep their native meaning.
  const selector = sections.map((parts, index) => parts.map(part => part.raw).join("") + `"${sectionMarker}${index}"`).join(";");
  return value => {
    const text = numfmt.format(selector, value, numericOutput);
    const section = text.at(-2) === sectionMarker ? Number(text.at(-1)) : NaN;
    return rounding[section]?.(value) ?? value;
  };
}

/** @param parts - Tokens from one numeric format section. @returns Its scale and rounding rule, when numeric. */
function compileSection(parts: ReturnType<typeof numfmt.tokenize>): Rounding | undefined {
  if (!parts.some(part => digits.has(part.type)) || parts.some(part => part.type === token.GENERAL || part.type === token.TEXT)) return;
  const format = parts.map(part => part.raw).join("");
  const info = numfmt.getFormatInfo(format);
  if (info.isDate || info.isText) return;
  const scalePower = Math.round(Math.log10(info.scale));
  if (info.type !== "scientific" && info.type !== "fraction") {
    return value => numfmt.round(value, info.maxDecimals + scalePower);
  }
  const magnitude = parts.filter(part => numeric.has(part.type)).map(part => part.raw).join("");
  const read = info.type === "scientific" ? readDisplayedScientific : readDisplayedFraction;
  return value => {
    const text = numfmt.format(magnitude, Math.abs(value), numericOutput).replace(/[% ,]+$/u, "").replaceAll(",", "");
    return Math.sign(value) * read(text, scalePower);
  };
}

/** @param text - Mantissa and exponent in a locale-independent format. @param scalePower - Format scaling.
 * @returns The scientific display value in workbook units. */
function readDisplayedScientific(text: string, scalePower: number): number {
  const parts = /^(\d+(?:\.\d*)?)[eE]([+-]?\d+)$/u.exec(text.trim());
  return parts ? Number(`${parts[1]}e${Number(parts[2]) - scalePower}`) : NaN;
}

/** @param text - Displayed fraction with an optional whole part. @param scalePower - Format scaling.
 * @returns The fraction in workbook units. */
function readDisplayedFraction(text: string, scalePower: number): number {
  const parts = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/u.exec(text.trim());
  if (parts) return (Number(parts[1] ?? 0) + Number(parts[2]) / Number(parts[3])) / (10 ** scalePower);
  return /^\s*\d*\s*$/u.test(text) ? Number(text) / (10 ** scalePower) : NaN;
}
