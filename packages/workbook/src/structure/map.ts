import { WorkbookError } from "../model/error";
import { workbookColumns, workbookRows } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import type { WorkbookAxisSpan, WorkbookAxisSplice } from "./types";
import { validateWorkbookAxisCopy } from "./copy/contract";

/** @param axis - Target worksheet axis. @returns Fixed length of the Excel coordinate space. */
export function workbookAxisLength(axis: WorkbookAxisSplice["axis"]): number {
  return axis === "row" ? workbookRows : workbookColumns;
}

/** @param splice - Serialized structural edit or proposed command. */
export function validateWorkbookAxisSplice(splice: WorkbookAxisSplice): void {
  if ((splice.axis !== "row" && splice.axis !== "column") || (splice.kind !== "insert" && splice.kind !== "delete")
    || typeof splice.sheetId !== "string" || !splice.sheetId || !Number.isSafeInteger(splice.index) || splice.index < 0
    || !Number.isSafeInteger(splice.count) || splice.count <= 0 || splice.index + splice.count > workbookAxisLength(splice.axis)) {
    throw new WorkbookError("invalid-input", "The requested inserted or deleted positions must be inside the worksheet.");
  }
  validateWorkbookAxisCopy(splice, workbookAxisLength(splice.axis));
}

/** @param position - Position before the change. @param splice - One edit of this axis.
 * @returns Position afterwards, or null for a removed or displaced position. */
export function mapWorkbookAxisPosition(position: number, { axis, index, count, kind }: WorkbookAxisSplice): number | null {
  if (position < index) return position;
  if (kind === "delete") return position < index + count ? null : position - count;
  const next = position + count;
  return next < workbookAxisLength(axis) ? next : null;
}

/** @param span - Source interval. @param splice - Structural change on the same axis.
 * @returns Its surviving positions by contiguous span, excluding newly inserted positions. */
export function mapWorkbookAxisSpan({ first, last }: WorkbookAxisSpan, splice: WorkbookAxisSplice): WorkbookAxisSpan[] {
  const { axis, index, kind, count } = splice;
  const priorEnd = Math.min(last, index - 1);
  const sourceStart = Math.max(first, kind === "insert" ? index : index + count);
  const sourceEnd = kind === "insert" ? Math.min(last, workbookAxisLength(axis) - count - 1) : last;
  const delta = kind === "insert" ? count : -count;
  const spans: WorkbookAxisSpan[] = [];
  if (first <= priorEnd) spans.push({ first, last: priorEnd });
  if (sourceStart <= sourceEnd) {
    const shifted = { first: sourceStart + delta, last: sourceEnd + delta };
    if (spans.length && shifted.first === priorEnd + 1) return [{ first, last: shifted.last }];
    spans.push(shifted);
  }
  return spans;
}

/** @param address - Source cell. @param splice - Structural change.
 * @returns Its surviving location, or null if removed from the grid. */
export function mapWorkbookAddress(address: WorkbookAddress, splice: WorkbookAxisSplice): WorkbookAddress | null {
  if (address.sheetId !== splice.sheetId) return address;
  const next = mapWorkbookAxisPosition(address[splice.axis], splice);
  return next === null ? null : next === address[splice.axis] ? address : { ...address, [splice.axis]: next };
}

/** @param range - A continuous reference or selection. @param splice - Structural change.
 * @returns Rectangle enclosing the surviving positions, including a gap inserted inside it, or null. */
export function mapWorkbookRange(range: WorkbookRange, splice: WorkbookAxisSplice): WorkbookRange | null {
  if (range.sheetId !== splice.sheetId) return range;
  const row = splice.axis === "row";
  const first = row ? range.startRow : range.startColumn;
  const last = row ? range.endRow : range.endColumn;
  const spans = mapWorkbookAxisSpan({ first, last }, splice);
  if (!spans.length) return null;
  const start = spans[0]!.first, end = spans.at(-1)!.last;
  return row ? { ...range, startRow: start, endRow: end } : { ...range, startColumn: start, endColumn: end };
}

/** @param splice - Validated operation. @returns The complete tail that can acquire or lose content. */
export function workbookAxisWriteRange(splice: WorkbookAxisSplice): WorkbookRange {
  return {
    sheetId: splice.sheetId, startRow: splice.axis === "row" ? splice.index : 0, endRow: workbookRows - 1,
    startColumn: splice.axis === "column" ? splice.index : 0, endColumn: workbookColumns - 1
  };
}
