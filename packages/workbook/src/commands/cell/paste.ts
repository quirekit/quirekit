import { WorkbookError } from "../../model/error";
import { workbookColumns, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { defineWorkbookCommand } from "../definition";
import type { WorkbookCommandContext } from "../types";
import { workbookMatrixLinks } from "./links";
import { workbookPasteSchema } from "./schema";
import type { WorkbookPasteOptions } from "./types";

/** Canonical clipboard transfer and rectangular format writer. */
export const pasteCells = defineWorkbookCommand({
  description: "Paste cell inputs, format patches, or both in one edit. Use expandTable to append consecutive rows directly below a native table without totals. Use rowOffsets and columnOffsets for non-contiguous destination rows and columns, onlyFormulas to keep other inputs, and source coordinates when copied formulas should shift relative references. Supply values instead of formulas to paste calculated values.",
  target: "range", category: "Cells", params: workbookPasteSchema,
  run({ paste }, options) { paste(options); }
});

/** @param values - Position indexes in the declared source or destination. @returns Whether all offsets increase strictly. */
function ordered(values: readonly number[]): boolean {
  return values.every((value, index) => index === 0 || value > values[index - 1]!);
}

/** @param target - Validated containing rectangle. @param options - Schema-validated matrix and optional geometry.
 * @param context - Transaction-local input, style and formula operations.
 * @param authorize - Checks and records the exact writes before they affect the draft. */
export function applyWorkbookPaste(target: WorkbookRange, options: WorkbookPasteOptions,
  context: Pick<WorkbookCommandContext, "set" | "format" | "translateFormula" | "includeImageAssets">,
  authorize: (ranges: readonly WorkbookRange[]) => void): void {
  const { cells, formats, rowOffsets, columnOffsets, source, onlyFormulas, imageAssets, hyperlinks } = options;
  const height = rowOffsets?.length ?? target.endRow - target.startRow + 1;
  const width = columnOffsets?.length ?? target.endColumn - target.startColumn + 1;
  if (height * width > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "Choose a smaller paste range.");
  if (rowOffsets && (!ordered(rowOffsets) || rowOffsets[height - 1]! > target.endRow - target.startRow)) {
    throw new WorkbookError("invalid-input", "Choose increasing paste rows within the target.");
  }
  if (columnOffsets && (!ordered(columnOffsets) || columnOffsets[width - 1]! > target.endColumn - target.startColumn)) {
    throw new WorkbookError("invalid-input", "Choose increasing paste columns within the target.");
  }
  if ((!cells && !formats) || (!cells && (source || hyperlinks || imageAssets || onlyFormulas))) {
    throw new WorkbookError("invalid-input", "Provide cell inputs or formats for the paste.");
  }
  if (cells && (cells.length !== height || cells.some(row => row.length !== width))
    || formats && (formats.indexes.length !== height || formats.indexes.some(row => row.length !== width
      || row.some(index => index !== null && index >= formats.styles.length)))) {
    throw new WorkbookError("invalid-input", "The paste matrices must match the destination rows and columns and use valid style indexes.");
  }
  if (source && (!ordered(source.rows) || source.rows.length !== (source.transpose ? width : height)
    || source.startColumn + (source.transpose ? height : width) > workbookColumns)) {
    throw new WorkbookError("invalid-input", "The original formula coordinates must match the copied matrix.");
  }
  const links = workbookMatrixLinks(hyperlinks, height, width);

  /** @param row - Matrix row. @param column - Matrix column. @returns Whether a format or input targets that cell. */
  function writes(row: number, column: number): boolean {
    const style = formats?.indexes[row]?.[column];
    return style != null || Boolean(cells && (!onlyFormulas || cells[row]![column]?.kind === "formula"));
  }

  /** @param column - Compact matrix index. @returns The original worksheet position including hidden gaps. */
  const physicalColumn = (column: number) => target.startColumn + (columnOffsets?.[column] ?? column);

  // Coalesce real destinations before running any write, including gaps in a filtered selection or a formulas-only paste.
  const scopes: WorkbookRange[] = [];
  const previous = new Map<number, number>();
  for (let row = 0; row < height; row++) {
    const destination = target.startRow + (rowOffsets?.[row] ?? row);
    let column = 0;
    while (column < width) {
      if (!writes(row, column)) { column++; continue; }
      const startColumn = physicalColumn(column);
      let endColumn = startColumn;
      while (++column < width && physicalColumn(column) === endColumn + 1 && writes(row, column)) endColumn++;
      const index = previous.get(startColumn);
      const last = index === undefined ? undefined : scopes[index];
      if (index !== undefined && last?.endRow === destination - 1 && last.endColumn === endColumn) {
        scopes[index] = { ...last, endRow: destination };
      } else {
        previous.set(startColumn, scopes.length);
        scopes.push({ sheetId: target.sheetId, startRow: destination, endRow: destination, startColumn, endColumn });
      }
    }
  }
  authorize(scopes);
  if (imageAssets) context.includeImageAssets(imageAssets);
  for (let row = 0; row < height; row++) {
    const destinationRow = target.startRow + (rowOffsets?.[row] ?? row);
    for (let column = 0; column < width; column++) {
      const destinationColumn = physicalColumn(column);
      const input = cells?.[row]?.[column];
      if (input !== undefined && (!onlyFormulas || input?.kind === "formula")) {
        let next = input;
        if (input?.kind === "formula" && source) {
          const rows = destinationRow - source.rows[source.transpose ? column : row]!;
          const columns = destinationColumn - source.startColumn - (source.transpose ? row : column);
          if (rows || columns) next = { kind: "formula", formula: context.translateFormula(input.formula, rows, columns) };
        }
        context.set(destinationRow, destinationColumn, next, links && (links.get(row * width + column) ?? null));
      }
      const style = formats?.indexes[row]?.[column];
      if (style != null) context.format(destinationRow, destinationColumn, formats!.styles[style]!);
    }
  }
}
