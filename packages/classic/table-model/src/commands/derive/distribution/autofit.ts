import type { Node as PMNode } from "@quirekit/pm";
import { createWordTableMap } from "../../../map";
import { wordTableCommandFailure } from "../../types";
import { writeTableCellWidths } from "./cells";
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
  if (createWordTableMap(table).diagnostics.length > 0) return wordTableCommandFailure("invalid-selection");
  if (behavior === "content") {
    const auto = { value: 0, unit: "auto" };
    return writeTableCellWidths(table, { width: auto, tableLayout: null }, () => auto);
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
    return writeTableCellWidths(table, { width: { value: fullWidthPct, unit: "pct" }, tableIndent: null, grid },
      (start, count) => ({ value: edge(start + count) - edge(start), unit: "pct" }));
  }
  return writeTableCellWidths(table, { width: { value: 0, unit: "auto" }, tableLayout: "fixed", grid },
    (start, count) => ({ value: span(start, count), unit: "dxa" }));
}
