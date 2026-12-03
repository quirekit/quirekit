import { WorkbookError } from "../../model/error";
import { workbookTransactionCellLimit } from "../../model/range";
import { mapWorkbookAxisSpan, workbookAxisLength } from "../../structure/map";
import { mapWorkbookMovedAxisSpan } from "../../structure/move";
import { copyWorkbookOutline, sameWorkbookAxisOutline, sameWorkbookOutlineVisibility } from "../outline/model";
import { relocateWorkbookAxisOutline } from "../outline/relocate";
import type { WorkbookAxisMove, WorkbookAxisSpan, WorkbookAxisSplice } from "../../structure/types";
import type { WorkbookDimensionAxis, WorkbookDimensionPatch, WorkbookDimensionSpan, WorkbookWorksheetDimensions, WorkbookWorksheetDimensionChange } from "./types";

const noSpans: readonly WorkbookDimensionSpan[] = Object.freeze([]);
export const emptyWorkbookDimensions: WorkbookWorksheetDimensions = Object.freeze({ rows: noSpans, columns: noSpans });
/** Default row height in points and column width in SpreadsheetML digit units. */
export const defaultWorkbookDimensions = Object.freeze({ row: 13.5, column: 7.8 });
export const workbookDimensionMaximum = Object.freeze({ row: 409.5, column: 255 });

/** @param axis - Changed axis. @returns The corresponding field in a worksheet layout. */
function dimensionKey(axis: WorkbookDimensionAxis): "rows" | "columns" { return axis === "row" ? "rows" : "columns"; }

/** @param spans - Sorted disjoint overrides. @param index - Zero-based coordinate.
 * @returns The override at that position, if present. */
export function workbookDimensionAt(spans: readonly WorkbookDimensionSpan[], index: number): WorkbookDimensionSpan | undefined {
  let low = 0, high = spans.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const span = spans[middle]!;
    if (index < span.first) high = middle;
    else if (index > span.last) low = middle + 1;
    else return span;
  }
}

/** @param left - One set of fields. @param right - Another set. @returns Whether the overridden fields agree. */
function sameFields(left: WorkbookDimensionPatch, right: WorkbookDimensionPatch): boolean {
  return left.size === right.size && left.hidden === right.hidden;
}

/** @param result - Ordered spans built so far. @param span - Next interval to append. */
function append(result: WorkbookDimensionSpan[], span: WorkbookDimensionSpan): void {
  const previous = result.at(-1);
  if (previous && previous.last + 1 === span.first && sameFields(previous, span)) {
    result[result.length - 1] = Object.freeze({ ...previous, last: span.last });
  } else result.push(Object.freeze(span));
}

/** @param value - Sparse dimensions at a checkpoint. @returns Whether it contains an authored override. */
export function hasWorkbookDimensions(value: WorkbookWorksheetDimensions | undefined): boolean {
  return Boolean(value && (value.rows.length || value.columns.length || value.outline));
}

/** @param spans - Canonical ordered intervals. @returns The number of physical positions to project. */
function dimensionCount(spans: readonly WorkbookDimensionSpan[]): number {
  return spans.reduce((total, { first, last }) => total + last - first + 1, 0);
}

/** @param value - Authored row and column overrides. */
function enforceDimensionBudget(value: WorkbookWorksheetDimensions): void {
  if (dimensionCount(value.rows) + dimensionCount(value.columns) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "Too many rows or columns have explicit dimensions in this worksheet.");
  }
  if (dimensionCount(value.columns.filter(span => span.hidden === true)) === workbookAxisLength("column")) {
    throw new WorkbookError("invalid-input", "Keep at least one column visible.");
  }
}

/** @param axis - Axis owning the size. @param patch - Proposed fields. */
function validateDimensionFields(axis: WorkbookDimensionAxis, { size, hidden }: WorkbookDimensionPatch): void {
  if (size === undefined && hidden === undefined || hidden !== undefined && typeof hidden !== "boolean"
    || size !== undefined && (!Number.isFinite(size) || size <= 0 || size > workbookDimensionMaximum[axis])) {
    throw new WorkbookError("invalid-input", "Dimensions need a positive size within the worksheet limits or an explicit visibility.");
  }
}

/** @param axis - Axis to validate. @param spans - Ordered source spans. @returns Frozen canonical spans. */
function copySpans(axis: WorkbookDimensionAxis, spans: readonly WorkbookDimensionSpan[]): readonly WorkbookDimensionSpan[] {
  if (!Array.isArray(spans) || spans.length > workbookTransactionCellLimit) throw new WorkbookError("invalid-input", "Invalid dimension intervals.");
  const result: WorkbookDimensionSpan[] = [];
  for (const { first, last, size, hidden } of spans) {
    validateDimensionFields(axis, { size, hidden });
    if (!Number.isSafeInteger(first) || first <= (result.at(-1)?.last ?? -1) || !Number.isSafeInteger(last) || last < first
      || last >= workbookAxisLength(axis)) throw new WorkbookError("invalid-input", "Dimension intervals must be ordered and disjoint.");
    append(result, { first, last, ...(size !== undefined && { size }), ...(hidden !== undefined && { hidden }) });
  }
  return result.length ? Object.freeze(result) : noSpans;
}

/** @param value - Untrusted checkpoint data. @returns Its validated, immutable dimension overrides. */
export function copyWorkbookDimensions(value: WorkbookWorksheetDimensions | undefined): WorkbookWorksheetDimensions {
  if (value === undefined) return emptyWorkbookDimensions;
  if (!value || typeof value !== "object") throw new WorkbookError("invalid-input", "Invalid worksheet dimensions.");
  const outline = copyWorkbookOutline(value.outline);
  const next = { rows: copySpans("row", value.rows), columns: copySpans("column", value.columns), ...(outline && { outline }) };
  enforceDimensionBudget(next);
  return hasWorkbookDimensions(next) ? Object.freeze(next) : emptyWorkbookDimensions;
}

/** @param dimensions - Source overrides. @param move - Authorized movement outside of outline group edges.
 * @returns The same-snapshot dimensions after replacing the destination band. */
export function moveWorkbookDimensions(dimensions: WorkbookWorksheetDimensions, move: WorkbookAxisMove): WorkbookWorksheetDimensions {
  const key = dimensionKey(move.axis);
  const spans = dimensions[key].flatMap(source => mapWorkbookMovedAxisSpan(source, move).map(span => ({ ...source, ...span })));
  spans.sort((left, right) => left.first - right.first);
  return copyWorkbookDimensions({ ...dimensions, [key]: spans });
}

/** @param changes - Validated draft or detached journal data.
 * @returns Immutable dimension effects that a receipt or observer can safely retain. */
export function sealWorkbookDimensionChanges(changes: readonly WorkbookWorksheetDimensionChange[] | undefined):
  readonly WorkbookWorksheetDimensionChange[] | undefined {
  if (!changes || Object.isFrozen(changes) && changes.every(({ before, after }) => Object.isFrozen(before) && Object.isFrozen(after))) return changes;
  return Object.freeze(changes.map(({ sheetId, before, after }) => Object.freeze({
    sheetId, before: copyWorkbookDimensions(before), after: copyWorkbookDimensions(after)
  })));
}

/** @param a - Current intervals. @param b - Previous intervals. @returns Semantic equality of canonical spans. */
function sameSpans(a: readonly WorkbookDimensionSpan[], b: readonly WorkbookDimensionSpan[]): boolean {
  return a === b || a.length === b.length && a.every((span, index) => {
    const next = b[index]!;
    return span.first === next.first && span.last === next.last && sameFields(span, next);
  });
}

/** @param a - Published overrides or default. @param b - Proposed overrides or default. @returns Whether they agree. */
export function sameWorkbookDimensions(a = emptyWorkbookDimensions, b = emptyWorkbookDimensions): boolean {
  return a === b || sameSpans(a.rows, b.rows) && sameSpans(a.columns, b.columns)
    && sameWorkbookAxisOutline(a.outline?.row, b.outline?.row) && sameWorkbookAxisOutline(a.outline?.column, b.outline?.column);
}

/** @param dimensions - Current overrides. @param axis - Axis being edited. @param range - Valid target positions.
 * @param patch - Fields to merge. @returns Sparse overrides split at every relevant boundary. */
export function patchWorkbookDimensions(dimensions: WorkbookWorksheetDimensions, axis: WorkbookDimensionAxis,
  range: WorkbookAxisSpan, patch: WorkbookDimensionPatch): WorkbookWorksheetDimensions {
  validateDimensionFields(axis, patch);
  if (range.last - range.first + 1 > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "Select fewer rows or columns.");
  const key = dimensionKey(axis);
  const spans: WorkbookDimensionSpan[] = [];
  let cursor = range.first;
  const fields = { ...(patch.size !== undefined && { size: patch.size }), ...(patch.hidden !== undefined && { hidden: patch.hidden }) };
  // Fill gaps in the current override list only inside the target, keeping other axis fields and bounds.
  for (const span of dimensions[key]) {
    if (span.last < range.first) { append(spans, span); continue; }
    if (span.first > range.last) {
      if (cursor <= range.last) { append(spans, { first: cursor, last: range.last, ...fields }); cursor = range.last + 1; }
      append(spans, span);
      continue;
    }
    if (span.first < range.first) append(spans, { ...span, last: range.first - 1 });
    if (cursor < span.first) append(spans, { first: cursor, last: span.first - 1, ...fields });
    const last = Math.min(range.last, span.last);
    append(spans, { ...span, ...fields, first: Math.max(range.first, span.first), last });
    cursor = last + 1;
    if (span.last > range.last) append(spans, { ...span, first: range.last + 1 });
  }
  if (cursor <= range.last) append(spans, { first: cursor, last: range.last, ...fields });
  const next = Object.freeze({ ...dimensions, [key]: Object.freeze(spans) });
  enforceDimensionBudget(next);
  return next;
}

/** @param dimensions - Overrides before an insertion or deletion. @param splice - Committed coordinate change.
 * @returns The surviving overrides at the new coordinates. */
export function relocateWorkbookDimensions(dimensions: WorkbookWorksheetDimensions, splice: WorkbookAxisSplice): WorkbookWorksheetDimensions {
  const key = dimensionKey(splice.axis);
  const axis = dimensions.outline?.[splice.axis];
  const moved = relocateWorkbookAxisOutline(axis, splice);
  const outline = moved === axis ? dimensions.outline : copyWorkbookOutline({ ...dimensions.outline, [splice.axis]: moved });
  if (!dimensions[key].length || dimensions[key].at(-1)!.last < splice.index) {
    if (outline === dimensions.outline) return dimensions;
    return Object.freeze({ rows: dimensions.rows, columns: dimensions.columns, ...(outline && { outline }) });
  }
  if (splice.kind === "insert" && dimensions[key].at(-1)!.last >= workbookAxisLength(splice.axis) - splice.count) {
    throw new WorkbookError("resource-limit", "This insertion would push row or column dimensions outside the worksheet.");
  }
  const spans: WorkbookDimensionSpan[] = [];
  for (const source of dimensions[key]) for (const span of mapWorkbookAxisSpan(source, splice)) append(spans, { ...source, ...span });
  const next = { rows: dimensions.rows, columns: dimensions.columns, [key]: Object.freeze(spans), ...(outline && { outline }) };
  return hasWorkbookDimensions(next) ? Object.freeze(next) : emptyWorkbookDimensions;
}

/** @param before - Previous dimensions. @param after - Proposed dimensions.
 * @returns Whether calculation needs a new manual row visibility projection. */
export function workbookRowVisibilityChanged(before: WorkbookWorksheetDimensions, after: WorkbookWorksheetDimensions): boolean {
  return !sameWorkbookOutlineVisibility(before.outline?.row, after.outline?.row) || !sameDimensionVisibility(before.rows, after.rows);
}

/** @param before - Previous layout. @param after - Published layout.
 * @returns Whether visible positions or the outline structure may change independently of sizes. */
export function workbookDimensionVisibilityOrOutlineChanged(before: WorkbookWorksheetDimensions, after: WorkbookWorksheetDimensions): boolean {
  return !sameWorkbookAxisOutline(before.outline?.row, after.outline?.row) || !sameWorkbookAxisOutline(before.outline?.column, after.outline?.column)
    || !sameDimensionVisibility(before.rows, after.rows) || !sameDimensionVisibility(before.columns, after.columns);
}

/** @param before - Previous axis overrides. @param after - Published axis overrides. @returns Whether hidden flags agree. */
function sameDimensionVisibility(before: readonly WorkbookDimensionSpan[], after: readonly WorkbookDimensionSpan[]): boolean {
  return before === after || sameSpans(visibility(before), visibility(after));
}

/** @param spans - Complete axis overrides. @returns Visibility intervals ignoring the sizes of individual dimensions. */
function visibility(spans: readonly WorkbookDimensionSpan[]): readonly WorkbookDimensionSpan[] {
  const result: WorkbookDimensionSpan[] = [];
  for (const { first, last, hidden } of spans) if (hidden !== undefined) append(result, { first, last, hidden });
  return result;
}
