import type { QuireRect } from "@quirekit/renderer";
import type { QuireTableGeometrySnapshot, QuireTableRowGeometry } from "../types";
import type { QuireTableBreakLeadState } from "./types";

const tableBreakLeadKey = "tableBreakLead";
const edgeEpsilon = 0.001;

/**
 * @param tableId - Continued table. @param height - Reserved space.
 * @returns Continuation state recording the space reserved above a continued table on a new page.
 */
export function createQuireTableBreakLeadState(tableId: string, height: number): Readonly<Record<string, unknown>> {
  return { [tableBreakLeadKey]: { tableId, height } satisfies QuireTableBreakLeadState };
}

/**
 * @param state - Page continuation state.
 * @param tableId - Table to match, or undefined for whichever table opens the page.
 * @returns Space reserved above the continued table, or 0.
 */
export function readQuireTableBreakLead(state: Readonly<Record<string, unknown>> | undefined, tableId?: string): number {
  const value = state?.[tableBreakLeadKey] as Partial<QuireTableBreakLeadState> | undefined;
  if (typeof value?.height !== "number" || typeof value.tableId !== "string") return 0;
  return tableId === undefined || value.tableId === tableId ? value.height : 0;
}

/**
 * Resolves the space a page fragment of a table needs below it: none when it holds the end of the table's last row,
 * otherwise the line drawn where the table breaks after its last part.
 *
 * @param table - Complete source table geometry.
 * @param bodyRows - Page-owned body rows of the fragment.
 * @returns Space below the fragment, in CSS pixels.
 */
export function resolveQuireTableFragmentTrailing(
  table: QuireTableGeometrySnapshot,
  bodyRows: readonly QuireTableRowGeometry[]
): number {
  const space = table.breakSpace;
  if (space === undefined || bodyRows.length === 0) return 0;
  const last = bodyRows.reduce((low, row) => bottomOf(row.rect) > bottomOf(low.rect) ? row : low);
  const source = table.rows.find(row => row.rowIndex === last.rowIndex);
  const closes = last.rowIndex === space.bottom.length - 1
    && (source === undefined || bottomOf(last.rect) >= bottomOf(source.rect) - edgeEpsilon);
  return closes ? 0 : space.bottom[last.rowIndex] ?? 0;
}

/**
 * Extends a table fragment into the space reserved where the table breaks between pages, so the line drawn on the
 * fragment's edge falls there: the top rows and cells reach up by the page-start space, the bottom ones down by the
 * space below the fragment.
 *
 * @param parts - Rows and cells of the fragment in source-flow coordinates.
 * @param lead - Space reserved above the fragment.
 * @param trailing - Space reserved below the fragment.
 * @returns Rows and cells with their outer edges moved, unchanged when both spaces are zero.
 */
export function extendQuireTableFragmentAtBreaks<Row extends { readonly rect: QuireRect }, Cell extends { readonly rect: QuireRect }>(
  parts: { readonly rows: readonly Row[]; readonly cells: readonly Cell[] },
  lead: number,
  trailing: number
): { readonly rows: readonly Row[]; readonly cells: readonly Cell[] } {
  if ((lead <= 0 && trailing <= 0) || parts.rows.length === 0) return parts;
  const rects = [...parts.rows, ...parts.cells].map(part => part.rect);
  const top = Math.min(...rects.map(rect => rect.y)), bottom = Math.max(...rects.map(bottomOf));
  const extend = <Part extends { readonly rect: QuireRect }>(part: Part): Part => {
    const up = lead > 0 && Math.abs(part.rect.y - top) <= edgeEpsilon ? lead : 0;
    const down = trailing > 0 && Math.abs(bottomOf(part.rect) - bottom) <= edgeEpsilon ? trailing : 0;
    return up === 0 && down === 0 ? part : { ...part, rect: { ...part.rect, y: part.rect.y - up, height: part.rect.height + up + down } };
  };
  return { rows: parts.rows.map(extend), cells: parts.cells.map(extend) };
}

/** @param rect - Rectangle. @returns Its bottom edge. */
function bottomOf(rect: QuireRect): number {
  return rect.y + rect.height;
}
