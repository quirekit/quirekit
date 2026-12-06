import type { ShapedRunData } from "../shaping";
import type { BreakUnit, RunGrapheme } from "../units";
import type { QuireTextLayoutOptions } from "../types";
import { measureBreakUnitAtIndex } from "../wrap/measurement";
import { measureRunGraphemes } from "../wrap/advances";
import { measureCharacterGrid } from "../character-grid/meter";

/** Measured extents of the text a tab aligns. */
export interface TextTabField {
  /** Width up to the next tab or hard break. */
  readonly width: number;
  /** Width before the first decimal separator, or the whole width when there is none. */
  readonly decimal: number;
}

/**
 * Measures the field following a tab with wrap's own width cache.
 *
 * Fields are disjoint, so no later tab scans this text again. A decimal stop
 * aligns the first full stop; a field without one aligns its end instead.
 *
 * @param units - Line-breaking units in source order.
 * @param index - Index of the tab unit.
 * @param measureText - Measurer for unshaped runs.
 * @param shapedData - Per-run shaping data.
 * @param cache - Per-wrap unit width cache.
 * @param characterGrid - Whether widths come from character-grid allocation.
 * @returns Field and decimal-prefix widths in CSS pixels.
 */
export function measureTextTabField(
  units: readonly BreakUnit[], index: number, measureText: QuireTextLayoutOptions["measureText"],
  shapedData: ReadonlyMap<number, ShapedRunData>, cache: number[], characterGrid: boolean
): TextTabField {
  let width = 0;
  let decimal: number | undefined;
  const field: RunGrapheme[] = [];
  for (let next = index + 1; next < units.length; next += 1) {
    const unit = units[next]!;
    if (unit.text === "\t" || unit.kind === "hardBreak") break;
    const separator = decimal === undefined ? unit.graphemes.findIndex(grapheme => grapheme.text === ".") : -1;
    if (separator >= 0) {
      const prefix = unit.graphemes.slice(0, separator);
      decimal = characterGrid ? measureCharacterGrid([...field, ...prefix])
        : width + measureRunGraphemes(prefix, measureText, shapedData)
          + prefix.reduce((sum, grapheme) => sum + (grapheme.spacingBefore ?? 0), 0);
    }
    width += measureBreakUnitAtIndex(units, next, measureText, shapedData, cache);
    if (characterGrid) field.push(...unit.graphemes);
  }
  if (characterGrid) width = measureCharacterGrid(field);
  return { width, decimal: decimal ?? width };
}
