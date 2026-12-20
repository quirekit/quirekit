import { formatWorkbookColumn, workbookRangesOverlap, type WorkbookRange } from "@quirekit/workbook";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { CapturedWorkbookView } from "./types";

/** @param operation - Native command proposed for either a trial or an approved change.
 * @returns Whether it has an exact execution path for records in display order. */
export function supportsWorkbookView(operation: string): boolean {
  return operation === "fillCells" || operation === "replaceMatchingCells" || operation === "setCells" || operation === "pasteCells"
    || operation === "clearCells" || operation === "setCellFormat";
}

/** @param view - Display selection. @param range - An ordinary A1 or range-reference target.
 * @returns Whether a rectangular edit could affect selected records or use display addresses as worksheet positions. */
export function overlapsWorkbookView(view: CapturedWorkbookView, range: WorkbookRange): boolean {
  return workbookRangesOverlap(view.displayRange, range) || !!view.enclosure && workbookRangesOverlap(view.enclosure, range)
    && view.rows.some(row => row >= range.startRow && row <= range.endRow);
}

/** @param view - Exact display shape supplied by the editor.
 * @param params - Unvalidated parameters of a matrix write to this selection.
 * @returns A rectangular candidate for normal schema validation when only one orientation is possible. */
export function normalizeWorkbookViewMatrix(view: CapturedWorkbookView, params: object): object {
  const { rows, columns } = view;
  const cells = "cells" in params ? params.cells : undefined;
  if (!view.enclosure || (rows.length !== 1 && columns.length !== 1) || !Array.isArray(cells)
    || cells.length !== rows.length * columns.length || cells.some(Array.isArray)) return params;
  return { ...params, cells: rows.length === 1 ? [cells] : cells.map(cell => [cell]) };
}

/** @param view - Record and field order captured by the host. @param params - Schema-validated cell matrix.
 * @returns The same sparse edit as a visible paste. Reorder whole rows once before handing off to the workbook. */
export function resolveWorkbookViewWrite(view: CapturedWorkbookView, params: object) {
  const { enclosure, rows, columns } = view;
  if (!enclosure) throw new QuireDocumentSdkError("invalid-input", "Select visible records in a single region before writing.");
  if (Object.keys(params).some(key => key !== "cells")) {
    throw new QuireDocumentSdkError("invalid-input", "Use only params.cells for a visible selection. The editor supplies the exact destinations.");
  }
  const cells = "cells" in params ? params.cells : undefined;
  if (!Array.isArray(cells) || cells.length !== rows.length
    || cells.some(line => !Array.isArray(line) || line.length !== columns.length)) {
    throw new QuireDocumentSdkError("invalid-input", `Supply cells in display order with exactly ${rows.length} rows and ${columns.length} columns. Read the selection first.`);
  }
  // Keep original formula references. Each matrix entry was authored for the physical address returned by readRange.
  const order = rows.map((row, index) => ({ row, index })).sort((a, b) => a.row - b.row);
  return { name: "pasteCells", target: enclosure, params: {
    cells: order.map(entry => cells[entry.index]),
    rowOffsets: order.map(entry => entry.row - enclosure.startRow),
    columnOffsets: columns.map(column => column - enclosure.startColumn)
  } };
}

/** @param view - Records and visible columns captured at request start.
 * @param params - Verified pattern and literal replacement. @returns The exact subset inside a physical worksheet range. */
export function resolveWorkbookViewReplacement(view: CapturedWorkbookView, params: object) {
  const { enclosure, rows, columns } = view;
  if (!enclosure) throw new QuireDocumentSdkError("invalid-input", "Select visible records in one region before replacing.");
  if ("onlyCells" in params) throw new QuireDocumentSdkError("invalid-input", "Omit onlyCells. The selection already identifies the cells to search.");
  // The enclosure may include unrelated or hidden records. Only the host can enumerate the permitted positions.
  const names = columns.map(formatWorkbookColumn);
  const onlyCells = rows.flatMap(row => names.map(name => name + (row + 1)));
  return { name: "replaceMatchingCells", target: enclosure, params: { ...params, onlyCells } };
}

/** @param view - Trusted host mapping. @param params - Command arguments after workbook schema validation.
 * @returns A normal native fill command for the exact records the model read. */
export function resolveWorkbookViewFill(view: CapturedWorkbookView, params: object) {
  const { enclosure, rows, columns } = view;
  if (!enclosure) throw new QuireDocumentSdkError("invalid-input", "Select visible cells in one sorted region before filling.");
  // A model may repeat the exact order it read. Only the captured coordinates may reach the native command.
  const rowOffsets = rows.map(row => row - enclosure.startRow);
  const supplied = "rowOffsets" in params ? params.rowOffsets : undefined;
  const conflicts = supplied !== undefined && (!Array.isArray(supplied) || supplied.length !== rowOffsets.length
    || rowOffsets.some((offset, index) => supplied[index] !== offset));
  if (("visibleOnly" in params && params.visibleOnly === false) || conflicts || "skipRowOffsets" in params) {
    throw new QuireDocumentSdkError("invalid-input", "Use the selection target alone. Its visible rows and order are supplied by the editor.");
  }
  const direction = "direction" in params ? params.direction : undefined;
  const sourceLength = "sourceLength" in params ? params.sourceLength : undefined;
  const horizontal = direction === "left" || direction === "right";
  if (typeof sourceLength !== "number" || sourceLength >= (horizontal ? columns : rows).length) {
    throw new QuireDocumentSdkError("invalid-input", "Keep at least one visible position after the sample.");
  }
  // Horizontal sample bands still count physical columns, including hidden ones between visible samples.
  const length = !horizontal ? sourceLength : direction === "right"
    ? columns[sourceLength - 1]! - enclosure.startColumn + 1
    : enclosure.endColumn - columns[columns.length - sourceLength]! + 1;
  return { name: "fillCells", target: enclosure, params: { ...params, sourceLength: length,
    visibleOnly: true, rowOffsets } };
}
