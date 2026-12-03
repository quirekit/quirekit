import { maskWorkbookNumberFormat } from "./mask";

/** Maximum precision offered by the workbook number format controls. */
export const workbookMaximumDecimalPlaces = 30;

/** @param code - Effective native number format. @returns Whether to derive precision from the calculated value. */
export function isWorkbookGeneralNumberFormat(code: string): boolean { return /^(?:General|G)$/iu.test(code.trim()); }

/** @param value - Numeric result displayed with General. @param delta - One more or fewer digit.
 * @returns A fixed or scientific format with the adjusted precision. */
export function stepWorkbookGeneralDecimal(value: number, delta: -1 | 1): string | undefined {
  if (!Number.isFinite(value)) return;
  const [mantissa, exponent] = String(Number(value.toPrecision(15))).split("e");
  const previous = mantissa!.split(".")[1]?.length ?? 0;
  const next = Math.min(workbookMaximumDecimalPlaces, Math.max(0, previous + delta));
  if (next === previous) return;
  return "0" + (next ? "." + "0".repeat(next) : "") + (exponent === undefined ? "" : "E+00");
}

/** @param section - Original section. @param mask - Same-length visible pattern tokens. @param delta - Precision step.
 * @returns Section with its mantissa adjusted, if the numeric fields are unambiguous. */
function stepSection(section: string, mask: string, delta: -1 | 1): string {
  const [mantissa] = mask.split(/E[+-][0#?]+/iu, 1);
  if (!mantissa || /[a-z@/"\[\]\\_*]/iu.test(mantissa)) return section;
  const fields = [...mantissa.matchAll(/[0#?.,]+/gu)].filter(match => /[0#?]/u.test(match[0]));
  if (fields.length !== 1) return section;
  const field = fields[0]!;
  const scale = field[0].match(/,+$/u)?.[0] ?? "";
  const digits = field[0].slice(0, field[0].length - scale.length);
  const [whole, decimals = "", extra] = digits.split(".");
  if (extra !== undefined || /[^0#?]/u.test(decimals) || !/[0#]/u.test(digits)) return section;
  const next = Math.min(workbookMaximumDecimalPlaces, Math.max(0, decimals.length + delta));
  if (next === decimals.length || decimals.length > workbookMaximumDecimalPlaces) return section;
  const fraction = delta > 0 ? decimals + "0" : decimals.slice(0, next);
  return section.slice(0, field.index) + (whole || (fraction ? "" : "0")) + (fraction ? "." + fraction : "")
    + scale + section.slice(field.index! + field[0].length);
}

/** @param code - Effective non-General number format. @param delta - One more or fewer digit.
 * @returns Changed code, preserving all nonnumeric sections and decorations. */
export function stepWorkbookNumberFormat(code: string, delta: -1 | 1): string | undefined {
  const masks = maskWorkbookNumberFormat(code, "d").split(";");
  if (masks.length > 4) return;
  let offset = 0;
  const next = masks.map((mask, index) => {
    const section = code.slice(offset, offset + mask.length);
    offset += mask.length + 1;
    return index === 3 ? section : stepSection(section, mask, delta);
  }).join(";");
  return next !== code && next.length <= 255 ? next : undefined;
}
