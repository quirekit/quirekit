import type { Node as PMNode } from "@quirekit/pm";
import { createWordTableMap } from "../../../map";
import { cloneCellWithAttrs, cloneRowWithAttrs, cloneTableWithRows } from "../node/clone";
import { wordTableCommandFailure, wordTableCommandSuccess } from "../../types";
import type { WordTableAutoFitBehavior, WordTableCommandResult } from "../../types";
import type { WordTableMeasuredSizing } from "./types";
import { validMeasuredSizing } from "./sizing";

/** Word's full-width table preference in fiftieths of a percent. */
const fullWidthPct = 5000;

/**
 * Applies one of Word's three AutoFit presets as an atomic attribute tuple.
 *
 * - content: auto table and cell preferences, autofit layout; tracks follow content.
 * - window: 100% table width, cell preferences in percent of the current widths, no indent.
 * - fixed: fixed layout, auto table width, every track and cell pinned to its current width.
 *
 * @param table - Canonical source table.
 * @param behavior - Requested AutoFit preset.
 * @param sizing - Fresh unscaled source geometry; required by window and fixed.
 * @returns Same-topology table, or a guarded failure.
 */
export function autoFitMeasuredTable(
  table: PMNode,
  behavior: WordTableAutoFitBehavior,
  sizing: WordTableMeasuredSizing | null
): WordTableCommandResult<PMNode> {
  if (behavior === "content") {
    const auto = { value: 0, unit: "auto" };
    return finish(table, { width: auto, tableLayout: null }, () => auto);
  }
  if (sizing === null || !validMeasuredSizing(table, sizing)) return wordTableCommandFailure("invalid-selection");
  // Measured CSS pixels enter the canonical model once, as twips.
  const widths = sizing.columnWidths.map(width => Math.round(width * 15));
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (!Number.isSafeInteger(total) || total <= 0 || widths.some(width => width <= 0)) return wordTableCommandFailure("invalid-selection");
  const previousGrid = Array.isArray(table.attrs.grid) ? table.attrs.grid : [];
  const grid = widths.map((value, index) => ({ ...previousGrid[index], width: { value, unit: "dxa" } }));
  const span = (start: number, count: number) => widths.slice(start, start + count).reduce((sum, width) => sum + width, 0);
  if (behavior === "window") {
    // Rounding cumulative edges keeps every row summing to exactly 100%, as Word writes it.
    const edge = (column: number) => Math.round(span(0, column) * fullWidthPct / total);
    return finish(table, { width: { value: fullWidthPct, unit: "pct" }, tableIndent: null, grid },
      (start, count) => ({ value: edge(start + count) - edge(start), unit: "pct" }));
  }
  return finish(table, { width: { value: 0, unit: "auto" }, tableLayout: "fixed", grid },
    (start, count) => ({ value: span(start, count), unit: "dxa" }));
}

/**
 * Rewrites the table attributes and every explicit cell's preferred width, keeping content and formatting.
 * @param table - Canonical source table.
 * @param tableAttrs - Table attribute updates.
 * @param cellWidth - Preferred width of a cell from its first grid column and span.
 * @returns Updated table, or the source table when nothing changed.
 */
function finish(
  table: PMNode,
  tableAttrs: Readonly<Record<string, unknown>>,
  cellWidth: (startColumn: number, gridSpan: number) => Readonly<Record<string, unknown>>
): WordTableCommandResult<PMNode> {
  const map = createWordTableMap(table);
  if (map.diagnostics.length > 0) return wordTableCommandFailure("invalid-selection");
  const byRow = new Map<number, Map<number, Readonly<Record<string, unknown>>>>();
  for (const cell of map.explicitCells) {
    const values = byRow.get(cell.rowIndex) ?? new Map<number, Readonly<Record<string, unknown>>>();
    values.set(cell.cellIndex, cellWidth(cell.range.startColumn, cell.gridSpan));
    byRow.set(cell.rowIndex, values);
  }
  const rows = table.children.map((row, rowIndex) => cloneRowWithAttrs(row, {}, row.children.map((cell, index) => {
    const width = byRow.get(rowIndex)?.get(index);
    return width === undefined ? cell : cloneCellWithAttrs(cell, { width });
  })));
  const result = cloneTableWithRows(table, tableAttrs, rows);
  return wordTableCommandSuccess(result.eq(table) ? table : result);
}
