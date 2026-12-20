import { workbookColumns } from "../../model/range";
import type { WorkbookAxisSpan } from "../../structure/types";
import { workbookDimensionAt } from "../dimensions/spans";
import type { WorkbookWorksheetDimensions } from "../dimensions/types";
import { workbookOutlineHidden } from "../outline/model";
import { unionWorkbookOutlineSpans, workbookOutlineSpanAt } from "../outline/spans";
import type { WorkbookSheetAppearance } from "../types";

/** @param spans - Hidden positions from independent sources.
 * @returns An interval index for common style queries and disjoint editing targets. */
function indexAxis(spans: readonly WorkbookAxisSpan[]) {
  const hidden = unionWorkbookOutlineSpans(spans);
  const prefix = [0];
  for (const { first, last } of hidden) prefix.push(prefix.at(-1)! + last - first + 1);

  /** @param position - Zero-based axis coordinate. @returns First span that has not ended before the position. */
  function lowerBound(position: number): number {
    let low = 0, high = hidden.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (hidden[middle]!.last < position) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** @param position - Exclusive endpoint. @returns Number of hidden positions preceding it. */
  function omitted(position: number): number {
    const index = lowerBound(position);
    const span = hidden[index];
    return prefix[index]! + (span ? Math.max(0, position - span.first) : 0);
  }

  return {
    /** @param position - Physical index. @returns Whether this position is excluded. */
    has(position: number) { return !!workbookOutlineSpanAt(hidden, position); },
    /** @param start - Inclusive start. @returns First unmasked position at or beyond the supplied index. */
    firstVisible(start: number) {
      const span = workbookOutlineSpanAt(hidden, start);
      return span ? span.last + 1 : start;
    },
    /** @param first - First selected position. @param last - Last selected position. @returns Visible count. */
    count(first: number, last: number) { return last - first + 1 - (omitted(last + 1) - omitted(first)); },
    /** @param first - First selected position. @param last - Last selected position.
     * @returns Only the visible intervals, without materializing every selected cell. */
    bands(first: number, last: number): WorkbookAxisSpan[] {
      const result: WorkbookAxisSpan[] = [];
      let next = first;
      for (let index = lowerBound(first); index < hidden.length; index++) {
        const span = hidden[index]!;
        if (span.first > last) break;
        if (next < span.first) result.push({ first: next, last: span.first - 1 });
        next = span.last + 1;
      }
      if (next <= last) result.push({ first: next, last });
      return result;
    }
  };
}

/** @param source - Imported worksheet layout. @param dimensions - Overrides in the same physical coordinates.
 * @returns Excluded spans. Later imported column runs win and explicit unhides override only manual flags. */
function layoutSpans(source: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions) {
  const rows = [...workbookOutlineHidden(dimensions.outline?.row)];
  const columns = [...workbookOutlineHidden(dimensions.outline?.column)];
  for (const span of dimensions.rows) if (span.hidden) rows.push(span);
  for (const span of dimensions.columns) if (span.hidden) columns.push(span);
  for (const [row, item] of source?.rows ?? []) {
    if (item.hidden && workbookDimensionAt(dimensions.rows, row)?.hidden === undefined) rows.push({ first: row, last: row });
  }
  if (source?.columns.some(span => span.hidden)) {
    const flags = new Uint8Array(workbookColumns);
    for (const { first, last, hidden } of source.columns) flags.fill(hidden ? 1 : 0, first, last + 1);
    for (const { first, last, hidden } of dimensions.columns) if (hidden !== undefined) flags.fill(0, first, last + 1);
    for (let index = 0; index < flags.length; index++) {
      if (!flags[index]) continue;
      const first = index;
      while (flags[index + 1]) index++;
      columns.push({ first, last: index });
    }
  }
  return { rows, columns };
}

/** @returns One worksheet's layout and current filter indexes, shared across toolbar reads and edits. */
export function createWorkbookSelectionVisibility() {
  /** @param source - Current imported basis. @param dimensions - Immutable manual and grouped visibility.
   * @returns The layout index, independent of personal filter changes. */
  function build(source: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions) {
    const spans = layoutSpans(source, dimensions);
    const layout = { rows: indexAxis(spans.rows), columns: indexAxis(spans.columns) };
    return { source, dimensions, spans, layout };
  }

  let basis: ReturnType<typeof build> | undefined;
  let filtered: { mask: readonly number[]; view: ReturnType<typeof build>["layout"] } | undefined;
  /** @param source - Current imported worksheet. @param dimensions - Published dimension state.
   * @param mask - Sorted hidden filter rows. @returns Both axis indexes for this view. */
  return function visibility(source: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions, mask?: readonly number[]) {
    if (!basis || basis.source !== source || basis.dimensions !== dimensions) {
      basis = build(source, dimensions);
      filtered = undefined;
    }
    if (!mask?.length) return basis.layout;
    if (filtered?.mask !== mask) {
      const spans = [...basis.spans.rows];
      for (let index = 0; index < mask.length; index++) {
        const first = mask[index]!;
        while (mask[index + 1] === mask[index]! + 1) index++;
        spans.push({ first, last: mask[index]! });
      }
      filtered = { mask, view: { rows: indexAxis(spans), columns: basis.layout.columns } };
    }
    return filtered.view;
  };
}
