import type { FUniver } from "@univerjs/core/facade";
import { SetColHiddenMutation, SetColVisibleMutation, SetRowHiddenMutation, SetRowVisibleMutation } from "@univerjs/sheets";
import { workbookDimensionAt, workbookOutlineHidden, workbookOutlineSpanAt, type WorkbookDimensionAxis,
  type WorkbookDimensionSpan, type WorkbookWorksheetDimensionChange } from "@quirekit/workbook";

/**
 * @param change - Dimension states on the same physical axes.
 * @param axis - Axis whose hidden flags belong to the native worksheet.
 * @param imported - Source flags inherited only where no manual override is present.
 * @returns Disjoint runs whose effective visibility changed, independent of filter masks.
 */
export function gridVisibilityDeltas({ before, after }: WorkbookWorksheetDimensionChange, axis: WorkbookDimensionAxis,
  imported: ReadonlySet<number>): WorkbookDimensionSpan[] {
  const field = axis === "row" ? "rows" : "columns";
  const previous = workbookOutlineHidden(before.outline?.[axis]);
  const next = workbookOutlineHidden(after.outline?.[axis]);
  const points = new Set<number>();
  for (const spans of [before[field], after[field]]) {
    for (const { first, last, hidden } of spans) if (hidden !== undefined) points.add(first).add(last + 1);
  }
  for (const spans of [previous, next]) for (const { first, last } of spans) points.add(first).add(last + 1);
  const boundaries = [...points].sort((a, b) => a - b);
  const result: WorkbookDimensionSpan[] = [];

  /** @param first - First changed index. @param last - Last changed index. @param hidden - Final native flag. */
  function append(first: number, last: number, hidden: boolean): void {
    const prior = result.at(-1);
    if (prior && prior.last + 1 === first && prior.hidden === hidden) result[result.length - 1] = { ...prior, last };
    else result.push({ first, last, hidden });
  }

  // Folds take precedence over manual flags. Visit individual file positions only where inheritance changed.
  for (let i = 1; i < boundaries.length; i++) {
    const first = boundaries[i - 1]!, last = boundaries[i]! - 1;
    const from = workbookOutlineSpanAt(previous, first) ? true : workbookDimensionAt(before[field], first)?.hidden;
    const to = workbookOutlineSpanAt(next, first) ? true : workbookDimensionAt(after[field], first)?.hidden;
    if (from === to) continue;
    if (!imported.size || from !== undefined && to !== undefined) {
      if (Boolean(from) !== Boolean(to)) append(first, last, Boolean(to));
      continue;
    }
    // If the override was removed, only positions whose file flag differs from the previous flag need a write.
    const hidden = to ?? !from;
    let start = first;
    for (let index = first; index <= last; index++) {
      const original = imported.has(index);
      if ((from ?? original) !== (to ?? original)) continue;
      if (start < index) append(start, index - 1, hidden);
      start = index + 1;
    }
    if (start <= last) append(start, last, hidden);
  }
  return result;
}

/** @param api - Existing grid command service. @param unitId - Native workbook. @param subUnitId - Worksheet.
 * @param axis - Axis to update. @param changes - Effective visibility deltas, excluding filtered rows.
 * @returns Whether the native worksheet accepted each visibility batch. */
export function replayGridVisibility(api: FUniver, unitId: string, subUnitId: string, axis: WorkbookDimensionAxis,
  changes: readonly WorkbookDimensionSpan[]): boolean {
  for (const hidden of [false, true]) {
    const ranges = changes.filter(span => span.hidden === hidden).map(({ first, last }) => axis === "row"
      ? { startRow: first, endRow: last, startColumn: 0, endColumn: 0 }
      : { startColumn: first, endColumn: last, startRow: 0, endRow: 0 });
    if (!ranges.length) continue;
    const mutation = axis === "row" ? (hidden ? SetRowHiddenMutation : SetRowVisibleMutation)
      : (hidden ? SetColHiddenMutation : SetColVisibleMutation);
    if (!api.syncExecuteCommand(mutation.id, { unitId, subUnitId, ranges })) return false;
  }
  return true;
}
