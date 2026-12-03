import { Type } from "typebox";
import type { WorkbookPasteOptions } from "../../commands/cell/types";
import { defineWorkbookCommand } from "../../commands/definition";
import { visibleWorkbookRowRanges } from "../../data/visibility";
import { WorkbookError } from "../../model/error";
import { workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { workbookTableStyleFormats, workbookTableStyleIndex } from "./formats";
import { workbookTableStylePresets, type WorkbookTableStyleOptions } from "./types";

const rgb = Type.String({ pattern: "^#[0-9A-Fa-f]{6}$", description: "Opaque RGB color as #RRGGBB." });

/** Shared table style operation for the workbench, SDK and assistant. */
export const applyTableStyle = defineWorkbookCommand({
  description: "Apply a table style to the target rectangle, preserving cell inputs, formulas, number formats, links and rules. Choose a color preset and optionally emphasize the first row or column and shade alternating rows or columns. Use palette to override individual colors on the preset. First row and alternating rows are enabled by default. Filtered-out rows are skipped.",
  target: "range", category: "Format",
  params: Type.Object({
    preset: Type.Union(workbookTableStylePresets.map(preset => Type.Literal(preset))),
    palette: Type.Optional(Type.Object({
      heading: Type.Optional(rgb), headingText: Type.Optional(rgb), body: Type.Optional(Type.Union([rgb, Type.Null()])),
      ink: Type.Optional(rgb), first: Type.Optional(rgb), band: Type.Optional(rgb), rule: Type.Optional(rgb)
    }, { additionalProperties: false })),
    firstRow: Type.Optional(Type.Boolean()), firstColumn: Type.Optional(Type.Boolean()),
    bandedRows: Type.Optional(Type.Boolean()), bandedColumns: Type.Optional(Type.Boolean())
  }, { additionalProperties: false }),
  run({ tableStyle }, options) { tableStyle(options); }
});

/** @param target - Reviewed worksheet rectangle. @param options - Validated preset and heading settings.
 * @param filter - Filter in the draft, including preceding commands.
 * @returns The palette and actual visible destination rows for the standard format writer. */
export function workbookTableStylePaste(target: WorkbookRange, options: WorkbookTableStyleOptions,
  filter: readonly number[]): WorkbookPasteOptions | undefined {
  if (workbookRangeSize(target) > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "Choose a smaller table style range.");
  const width = target.endColumn - target.startColumn + 1;
  const rowOffsets = visibleWorkbookRowRanges(target, filter).flatMap(({ startRow, endRow }) =>
    Array.from({ length: endRow - startRow + 1 }, (_, index) => startRow - target.startRow + index));
  if (!rowOffsets.length) return;
  const indexes = rowOffsets.map(row => Array.from({ length: width }, (_, column) => workbookTableStyleIndex(options, row, column)));
  return { rowOffsets, formats: { styles: [...workbookTableStyleFormats(options.preset, options.palette)], indexes } };
}
