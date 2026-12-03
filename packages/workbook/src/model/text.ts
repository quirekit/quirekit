import { Type } from "typebox";
import { Check } from "typebox/value";
import { workbookCellFormatSchema } from "../presentation/format";
import { WorkbookError } from "./error";
import type { WorkbookTextCell, WorkbookTextRange, WorkbookTextRun, WorkbookTextStyle, WorkbookTextStylePatch } from "./types";

const { fontFamily, fontSize, bold, italic, underline, strike, color } = workbookCellFormatSchema.properties;
const font = { fontFamily, fontSize, bold, italic, underline, strike } as const;
const styleFields = ["fontFamily", "fontSize", "bold", "italic", "underline", "strike", "color"] as const;
const opaqueColor = Type.Optional(Type.String({ pattern: "^#[0-9A-Fa-f]{6}$" }));
const textStyle = Type.Object({ ...font, color: opaqueColor }, { additionalProperties: false });
/** Patch applied to one UTF-16 selection. */
export const workbookTextStylePatchSchema = Type.Object({ ...font, color }, { additionalProperties: false, minProperties: 1 });
/** One nonempty text span with a supported font. The containing value validates its positions. */
export const workbookTextRunSchema = Type.Object({
  start: Type.Integer({ minimum: 0 }), end: Type.Integer({ minimum: 1 }), style: textStyle
}, { additionalProperties: false });

/** @param value - Original literal string. @param offset - UTF-16 boundary.
 * @returns Whether the boundary belongs to the string and keeps a surrogate pair intact. */
export function isWorkbookTextBoundary(value: string, offset: number): boolean {
  if (!Number.isInteger(offset) || offset < 0 || offset > value.length) return false;
  const left = value.charCodeAt(offset - 1), right = value.charCodeAt(offset);
  return !(left >= 0xd800 && left <= 0xdbff && right >= 0xdc00 && right <= 0xdfff);
}

/** @param value - Source text. @param range - Intended nonempty text span. */
function requireTextRange(value: string, { start, end }: WorkbookTextRange): void {
  if (start >= end || !isWorkbookTextBoundary(value, start) || !isWorkbookTextBoundary(value, end)) {
    throw new WorkbookError("invalid-input", "Choose a nonempty text range without splitting a Unicode character.");
  }
}

/** @param left - Previous run font. @param right - Next run font. @returns Whether every explicit font attribute matches. */
function sameTextStyle(left: WorkbookTextStyle, right: WorkbookTextStyle): boolean {
  return left === right || styleFields.every(field => left[field] === right[field]);
}

/** @param left - Current authored runs. @param right - New authored runs. @returns Whether character formatting is unchanged. */
export function sameWorkbookTextRuns(left?: readonly WorkbookTextRun[], right?: readonly WorkbookTextRun[]): boolean {
  if (left === right) return true;
  const previous = left ?? [], next = right ?? [];
  return previous.length === next.length && previous.every(({ start, end, style }, index) => {
    const run = next[index]!;
    return start === run.start && end === run.end && sameTextStyle(style, run.style);
  });
}

/** @param value - Literal cell text. @param runs - Sparse overrides submitted with the value.
 * @returns Frozen, merged runs, or undefined when the whole value inherits its cell font. */
export function copyWorkbookTextRuns(value: string, runs?: readonly WorkbookTextRun[]): readonly WorkbookTextRun[] | undefined {
  if (runs === undefined) return;
  if (!Array.isArray(runs) || runs.length > value.length) throw new WorkbookError("invalid-input", "Use ordered character formatting within the cell text.");
  const result: WorkbookTextRun[] = [];
  let consumed = 0;
  for (const run of runs) {
    if (!Check(workbookTextRunSchema, run) || run.start < consumed) {
      throw new WorkbookError("invalid-input", "Character formatting runs must be ordered and disjoint.");
    }
    requireTextRange(value, run);
    consumed = run.end;
    const style = Object.freeze(Object.fromEntries(styleFields.flatMap(field => {
      const value = run.style[field];
      return value === undefined ? [] : [[field, field === "color" && typeof value === "string" ? value.toUpperCase() : value]];
    }))) as WorkbookTextStyle;
    if (!Object.keys(style).length) continue;
    const previous = result[result.length - 1];
    if (previous?.end === run.start && sameTextStyle(previous.style, style)) {
      result[result.length - 1] = Object.freeze({ start: previous.start, end: run.end, style: previous.style });
    } else result.push(Object.freeze({ start: run.start, end: run.end, style }));
  }
  return result.length ? Object.freeze(result) : undefined;
}

/** @param input - Literal cell including prior overrides. @param range - Selected UTF-16 span. @param patch - Font attributes to apply.
 * @returns Updated cell with other attributes and spans preserved. */
export function formatWorkbookText(input: WorkbookTextCell, range: WorkbookTextRange, patch: WorkbookTextStylePatch): WorkbookTextCell {
  requireTextRange(input.value, range);
  if (!Check(workbookTextStylePatchSchema, patch)) throw new WorkbookError("invalid-input", "Use supported character formatting.");
  const runs = input.textRuns ?? [];
  const cuts = [...new Set([range.start, range.end, ...runs.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b);
  const formatted: WorkbookTextRun[] = [];
  let index = 0;
  // Walk run boundaries once so selections crossing previously styled and inherited text receive the same patch.
  for (let cursor = 0; cursor + 1 < cuts.length; cursor++) {
    const start = cuts[cursor]!, end = cuts[cursor + 1]!;
    while (index < runs.length && runs[index]!.end <= start) index++;
    const prior = runs[index];
    const before = prior && prior.start <= start ? prior.style : undefined;
    const inside = start >= range.start && end <= range.end;
    if (!inside && !before) continue;
    const style = inside ? { ...before, ...patch, ...(patch.color === null && { color: undefined }) } as WorkbookTextStyle : before!;
    formatted.push({ start, end, style });
  }
  const textRuns = copyWorkbookTextRuns(input.value, formatted);
  return { kind: "value", value: input.value, ...(textRuns && { textRuns }) };
}

/** @param input - Previous literal and its run positions. @param value - Text from the native input surface.
 * @returns Mapped overrides around the edited span. Inserted text inherits the font at the edit boundary. */
export function replaceWorkbookText(input: WorkbookTextCell, value: string): WorkbookTextCell {
  if (input.value === value) return input;
  const runs = input.textRuns;
  if (!runs?.length || !value) return { kind: "value", value };
  const previous = input.value;
  let start = 0, oldEnd = previous.length, newEnd = value.length;
  while (start < Math.min(oldEnd, newEnd) && previous[start] === value[start]) start++;
  while (!isWorkbookTextBoundary(previous, start) || !isWorkbookTextBoundary(value, start)) start--;
  while (oldEnd > start && newEnd > start && previous[oldEnd - 1] === value[newEnd - 1]) { oldEnd--; newEnd--; }
  while (!isWorkbookTextBoundary(previous, oldEnd) || !isWorkbookTextBoundary(value, newEnd)) { oldEnd++; newEnd++; }
  const mapped: WorkbookTextRun[] = [];
  for (const run of runs) {
    if (run.start >= start) break;
    mapped.push({ ...run, end: Math.min(start, run.end) });
  }
  const inherited = runs.find(run => run.start <= Math.max(0, start - 1) && run.end > Math.max(0, start - 1))?.style;
  if (inherited && newEnd > start) mapped.push({ start, end: newEnd, style: inherited });
  const shift = newEnd - oldEnd;
  for (const run of runs) {
    if (run.end > oldEnd) mapped.push({ ...run, start: Math.max(run.start, oldEnd) + shift, end: run.end + shift });
  }
  const textRuns = copyWorkbookTextRuns(value, mapped);
  return { kind: "value", value, ...(textRuns && { textRuns }) };
}
