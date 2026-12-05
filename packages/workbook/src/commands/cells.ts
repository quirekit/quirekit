import { Type } from "typebox";
import { WorkbookError } from "../model/error";
import { parseWorkbookRange } from "../model/range";
import { formatWorkbookText, workbookTextStylePatchSchema } from "../model/text";
import type { WorkbookCell } from "../model/types";
import { insertCellLineBreaks } from "./cell/line-breaks";
import { workbookMatrixLinks } from "./cell/links";
import { workbookSetCellsSchema } from "./cell/schema";
import { replaceCellText } from "./cell/text";
import { defineWorkbookCommand } from "./definition";

/** Built-in range commands and the metadata presented by SDK clients. */
export const workbookCellCommands = Object.freeze({
  replaceCellText,
  insertCellLineBreaks,
  setCells: defineWorkbookCommand({
    description: "Replaces cell inputs. On one cell, pass value for literal text, a number, a boolean or null, or formula with its = prefix. For a rectangle, pass a cells matrix with one row per target row. Null clears a cell. Use expandTable to include newly written rows immediately below a native table without totals. Set a text value in a native table header to rename that column and update its existing structured references. Use text values for identifiers with leading zeros. To reuse a local image, use its registered assetId. Add new local media through the workbook editor.",
    target: "range",
    category: "Cells",
    params: workbookSetCellsSchema,
    run({ target, set, includeImageAssets }, params) {
      const height = target.endRow - target.startRow + 1;
      const width = target.endColumn - target.startColumn + 1;
      if (!("cells" in params)) {
        if (height !== 1 || width !== 1) throw new WorkbookError("invalid-input", "Use a single cell for value or formula parameters, or supply a cells matrix for the whole range.");
        const input: WorkbookCell | null = "formula" in params ? { kind: "formula", formula: params.formula }
          : params.value === null ? null : { kind: "value", value: params.value };
        set(target.startRow, target.startColumn, input);
        return;
      }
      const { cells, imageAssets, hyperlinks } = params;
      if (cells.length !== height || cells.some(row => row.length !== width)) {
        throw new WorkbookError("invalid-input", "The cell matrix must have the same rows and columns as the target.");
      }
      const links = workbookMatrixLinks(hyperlinks, height, width);
      if (imageAssets) includeImageAssets(imageAssets);
      cells.forEach((row, rowIndex) => row.forEach((input, columnIndex) => {
        set(target.startRow + rowIndex, target.startColumn + columnIndex, input,
          links && (links.get(rowIndex * width + columnIndex) ?? null));
      }));
    }
  }),

  formatCellText: defineWorkbookCommand({
    description: "Sets font attributes on selected characters of one literal text cell. Use the authored text and existing textRuns from read. The start is inclusive and end is exclusive, using zero-based UTF-16 code units. A null color removes the run color.",
    target: "range",
    category: "Formatting",
    params: Type.Object({
      start: Type.Integer({ minimum: 0, maximum: 32_766 }), end: Type.Integer({ minimum: 1, maximum: 32_767 }),
      style: workbookTextStylePatchSchema
    }, { additionalProperties: false }),
    run({ target, get, set }, { start, end, style }) {
      if (target.startRow !== target.endRow || target.startColumn !== target.endColumn) {
        throw new WorkbookError("invalid-input", "Select one text cell for character formatting.");
      }
      const { startRow: row, startColumn: column } = target;
      const input = get(row, column);
      if (input?.kind !== "value" || typeof input.value !== "string") {
        throw new WorkbookError("invalid-input", "Choose a literal text cell to format selected characters.");
      }
      set(row, column, formatWorkbookText({ ...input, value: input.value }, { start, end }, style));
    }
  }),

  fillFormula: defineWorkbookCommand({
    description: "Fills an Excel formula across one range. Interpret the formula at the anchor cell, then adjust relative references for each destination.",
    target: "range",
    category: "Formulas",
    requires: ["calculation"],
    params: Type.Object({
      anchor: Type.String({ description: "One A1 cell inside the target.", minLength: 2, maxLength: 13 }),
      formula: Type.String({ description: "Formula at the anchor, including the = prefix.", pattern: "^=", minLength: 2, maxLength: 8_192 })
    }, { additionalProperties: false }),
    run({ target, set, translateFormula }, { anchor, formula }) {
      const { startRow, endRow, startColumn, endColumn } = parseWorkbookRange(target.sheetId, anchor);
      if (startRow !== endRow || startColumn !== endColumn || startRow < target.startRow || startRow > target.endRow
        || startColumn < target.startColumn || startColumn > target.endColumn) {
        throw new WorkbookError("invalid-input", "Choose a single anchor cell inside the formula fill range.");
      }
      for (let row = target.startRow; row <= target.endRow; row++) {
        for (let column = target.startColumn; column <= target.endColumn; column++) {
          set(row, column, { kind: "formula", formula: translateFormula(formula, row - startRow, column - startColumn) });
        }
      }
    }
  }),

  clearCells: defineWorkbookCommand({
    description: "Clears values, formulas and hyperlinks in the selected range.",
    target: "range",
    category: "Cells",
    params: Type.Object({}, { additionalProperties: false }),
    run({ target, set }) {
      for (let row = target.startRow; row <= target.endRow; row++) {
        for (let column = target.startColumn; column <= target.endColumn; column++) set(row, column, null);
      }
    }
  })
});
