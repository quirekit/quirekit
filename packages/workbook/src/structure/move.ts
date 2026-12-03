import { WorkbookError } from "../model/error";
import { workbookColumns, workbookRows } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import { workbookAxisLength } from "./map";
import type { WorkbookAxisMove, WorkbookAxisSpan } from "./types";

/** A move requires a new candidate with explicit permission to replace the destination. */
export class WorkbookAxisMoveConfirmationRequired extends WorkbookError {
  /** @param message - Reason to review replacement before submitting. */
  constructor(message = "移动会替换目标中的现有内容或格式。请确认后再移动。") { super("operation-conflict", message); }
}

/** @param move - Untrusted movement from a command, checkpoint or journal. */
export function validateWorkbookAxisMove({ sheetId, axis, kind, index, count, destination }: WorkbookAxisMove): void {
  if (typeof sheetId !== "string" || !sheetId || axis !== "row" && axis !== "column" || kind !== "move"
    || !Number.isSafeInteger(index) || !Number.isSafeInteger(destination) || !Number.isSafeInteger(count)
    || Math.min(index, destination) < 0 || count < 1 || Math.max(index, destination) + count > workbookAxisLength(axis)) {
    throw new WorkbookError("invalid-input", "源行列和目标行列必须完整位于同一工作表内。");
  }
}

/** @param range - Cell selection that determines the axes. @param axis - Direction of the move.
 * @returns Inclusive interval on the requested axis. */
export function workbookRangeAxisSpan(range: WorkbookRange, axis: WorkbookAxisMove["axis"]): WorkbookAxisSpan {
  return axis === "row" ? { first: range.startRow, last: range.endRow } : { first: range.startColumn, last: range.endColumn };
}

/** @param sheetId - Worksheet of the span. @param axis - Its direction. @param span - Inclusive physical interval.
 * @returns Whole rows or columns within the worksheet limits. */
function wholeAxisRange(sheetId: string, axis: WorkbookAxisMove["axis"], { first, last }: WorkbookAxisSpan): WorkbookRange {
  return axis === "row" ? { sheetId, startRow: first, endRow: last, startColumn: 0, endColumn: workbookColumns - 1 }
    : { sheetId, startColumn: first, endColumn: last, startRow: 0, endRow: workbookRows - 1 };
}

/** @param move - Validated coordinate change. @returns Both complete bands for write authorization. */
export function workbookAxisMoveRanges({ sheetId, axis, index, destination, count }: WorkbookAxisMove): readonly [WorkbookRange, WorkbookRange] {
  return [wholeAxisRange(sheetId, axis, { first: index, last: index + count - 1 }),
    wholeAxisRange(sheetId, axis, { first: destination, last: destination + count - 1 })];
}

/** @param move - Validated coordinate change. @returns Only the destination positions that do not belong to the source. */
export function workbookAxisMoveReplacement({ sheetId, axis, index, destination, count }: WorkbookAxisMove): WorkbookRange | null {
  if (index === destination) return null;
  const first = destination < index ? destination : Math.max(destination, index + count);
  const end = destination < index ? Math.min(index, destination + count) : destination + count;
  return wholeAxisRange(sheetId, axis, { first, last: end - 1 });
}

/** @param position - Coordinate in the original worksheet. @param move - One axis edit.
 * @returns Surviving location. A source position wins when the two bands overlap. */
export function mapWorkbookMovedAxisPosition(position: number, { index, count, destination }: WorkbookAxisMove): number | null {
  if (position >= index && position < index + count) return position + destination - index;
  return position >= destination && position < destination + count ? null : position;
}

/** @param address - Point being moved. @param move - Same-sheet relocation. @returns Its new address or null when replaced. */
export function mapWorkbookMovedAddress(address: WorkbookAddress, move: WorkbookAxisMove): WorkbookAddress | null {
  if (address.sheetId !== move.sheetId) return address;
  const prior = address[move.axis];
  const mapped = mapWorkbookMovedAxisPosition(prior, move);
  return mapped === null ? null : mapped === prior ? address : { ...address, [move.axis]: mapped };
}

/** @param span - Authored reference interval. @param move - Validated original bands.
 * @returns Reference following the complete moved source or retaining its original footprint. */
export function mapWorkbookMovedReferenceSpan(span: WorkbookAxisSpan, { index, count, destination }: WorkbookAxisMove): WorkbookAxisSpan | null {
  if (index === destination) return span;
  const { first, last } = span;
  if (first >= index && last < index + count) return { first: first + destination - index, last: last + destination - index };
  return first >= destination && last < destination + count ? null : span;
}

/** @param span - Physical coverage, possibly extending across either band. @param move - Axis mapping.
 * @returns Sorted surviving pieces. Partitioning requires at most four internal cuts. */
export function mapWorkbookMovedAxisSpan(span: WorkbookAxisSpan, move: WorkbookAxisMove): WorkbookAxisSpan[] {
  const { index, destination, count } = move;
  const { first, last } = span;
  if (index === destination || (last < index || first >= index + count) && (last < destination || first >= destination + count)) return [span];
  const cuts = [...new Set([first, index, index + count, destination, destination + count, last + 1])]
    .filter(position => position >= first && position <= last + 1).sort((left, right) => left - right);
  const pieces: WorkbookAxisSpan[] = [];
  let previousOffset: number | undefined;
  for (const [position, start] of cuts.slice(0, -1).entries()) {
    const mapped = mapWorkbookMovedAxisPosition(start, move);
    if (mapped === null) continue;
    const offset = mapped - start;
    const last = cuts[position + 1]! - 1 + offset;
    const previous = pieces.at(-1);
    // Relative rules retain their authored origin through cuts inside a uniformly moved span.
    if (previous && offset === previousOffset && previous.last + 1 === mapped) pieces[pieces.length - 1] = { first: previous.first, last };
    else pieces.push({ first: mapped, last });
    previousOffset = offset;
  }
  return pieces.sort((left, right) => left.first - right.first);
}

/** @param range - Original rectangle. @param axis - Axis changed. @param span - Its new interval.
 * @returns Rectangle with the original interval in the perpendicular direction. */
function replaceRangeAxis(range: WorkbookRange, axis: WorkbookAxisMove["axis"], { first, last }: WorkbookAxisSpan): WorkbookRange {
  return axis === "row" ? { ...range, startRow: first, endRow: last } : { ...range, startColumn: first, endColumn: last };
}

/** @param range - Authored rectangular reference. @param move - Same-sheet relocation. @returns The reference at the new revision. */
export function mapWorkbookMovedReference(range: WorkbookRange, move: WorkbookAxisMove): WorkbookRange | null {
  if (range.sheetId !== move.sheetId) return range;
  const span = workbookRangeAxisSpan(range, move.axis);
  const mapped = mapWorkbookMovedReferenceSpan(span, move);
  return mapped === null ? null : mapped === span ? range : replaceRangeAxis(range, move.axis, mapped);
}

/** @param range - Owned cells for region rules and physical objects. @param move - Same-sheet relocation. @returns Exact surviving coverage. */
export function mapWorkbookMovedCoverage(range: WorkbookRange, move: WorkbookAxisMove): WorkbookRange[] {
  if (range.sheetId !== move.sheetId) return [range];
  const span = workbookRangeAxisSpan(range, move.axis);
  return mapWorkbookMovedAxisSpan(span, move).map(piece => piece === span ? range : replaceRangeAxis(range, move.axis, piece));
}
