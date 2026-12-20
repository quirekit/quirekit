import type { IDocumentBody } from "@univerjs/core";
import { formatWorkbookProgressEntry, isWorkbookTextValidationType, parseWorkbookValidationEntry, sameWorkbookCell,
  workbookStructuredTableHeaderAt, workbookValidationDefinitionAt, type WorkbookAddress, type WorkbookCommandCall, type WorkbookSession } from "@quirekit/workbook";
import { fromGridText, gridTextValue } from "../presentation/text/cell";
import { projectGridSelection, sourceGridCell } from "../row-view/coordinates";
import type { WorkbookGridOptions, WorkbookGridSelection } from "../types";
import type { GridTextEditBasis } from "./types";
import { captureGridSelectionEntry } from "./entry";

/** @param options - Mounted worksheet and view. @param display - Cell under the cursor.
 * @param openingText - Whether the editor opened with the existing text.
 * @param active - Selection in displayed coordinates. @returns Original physical targets and entry rules. */
export function captureGridTextEdit(options: WorkbookGridOptions, display: WorkbookAddress, openingText: boolean,
  active: () => WorkbookGridSelection | null): GridTextEditBasis {
  const { workbook, filterView } = options;
  const cell = sourceGridCell(options, display);
  const current = workbook.readCell(cell).input;
  const text = openingText && current?.kind === "value" && typeof current.value === "string" ? { ...current, value: current.value } : undefined;
  const font = workbook.readFormat(cell);
  const header = workbookStructuredTableHeaderAt(workbook, cell);
  const entry = captureGridSelectionEntry(workbook, cell, () => {
    const selected = active();
    return selected && projectGridSelection(filterView, selected, "source");
  }, () => filterView?.rows(cell.sheetId) ?? workbook.filteredRows(cell.sheetId));
  return { cell, entry, text, validation: header ? undefined : workbookValidationDefinitionAt(workbook, cell), revision: workbook.revision, font,
    textFormat: header || font.numberFormat === "@" && (!openingText || current?.kind !== "formula") };
}

/**
 * @param options - Mount whose write was acknowledged.
 * @param active - Native selection after publication, in displayed coordinates.
 * @param edit - Draft that acquired more input while the write was pending.
 * @returns Fresh rules and entry targets only for our immediately following revision at the same physical cell.
 */
export function continueGridTextEdit(options: WorkbookGridOptions, active: () => WorkbookGridSelection | null,
  edit: GridTextEditBasis): GridTextEditBasis {
  const display = active()?.cell;
  if (!display || options.workbook.revision !== edit.revision + 1) return edit;
  // A private sort or a concurrent change must not redirect pending characters to another row.
  const { sheetId, row, column } = sourceGridCell(options, display);
  if (sheetId !== edit.cell.sheetId || row !== edit.cell.row || column !== edit.cell.column) return edit;
  return captureGridTextEdit(options, display, true, active);
}

/** @param value - Current editing text. @param basis - Rules and literal prefixes when this edit opened.
 * @returns Authored value before character formatting is applied. */
export function gridDraftInput(value: string, basis: GridTextEditBasis) {
  return parseWorkbookValidationEntry(value, basis.validation?.type, basis.text?.value, basis.textFormat ? "@" : undefined);
}

/**
 * @param workbook - Authoritative worksheet contents.
 * @param basis - Source address and entry rules captured when editing began.
 * @param draft - Live document including character formatting.
 * @param color - Native foreground to exclude from explicit formatting.
 * @param forSave - Require an acknowledged write even for plain entries normally owned by the grid.
 * @param selection - Multi-cell confirmation planner, including when the active value is unchanged.
 * @returns Undefined for native confirmation, null for unchanged input, or a canonical batch.
 */
export function gridDraftWrite(workbook: WorkbookSession, basis: GridTextEditBasis, draft: IDocumentBody, color: string,
  forSave: boolean, selection?: ReturnType<typeof captureGridSelectionEntry>): WorkbookCommandCall[] | null | undefined {
  const text = gridTextValue(draft);
  const plain = gridDraftInput(text, basis);
  const next = plain?.kind === "value" && typeof plain.value === "string"
    ? fromGridText(draft, basis.font, basis.text, text.length - plain.value.length, color) : plain;
  const progress = basis.validation?.type === "progress";
  if (!forSave) {
    const literalPrefix = basis.text && /^['=]/u.test(basis.text.value) && text[0] === basis.text.value[0];
    const leadingZero = next?.kind === "value" && typeof next.value === "string" && /^[+-]?0\d/u.test(next.value);
    if (!progress && !basis.textFormat && !isWorkbookTextValidationType(basis.validation?.type) && !basis.text?.textRuns
      && !(next?.kind === "value" && next.textRuns) && !literalPrefix && !leadingZero) return;
  }
  const current = workbook.readCell(basis.cell).input;
  const unchanged = sameWorkbookCell(current, next) || (progress && current?.kind === "value" && typeof current.value === "number"
    && `${text.replace(/%$/u, "")}%` === formatWorkbookProgressEntry(current.value));
  if (selection) return selection(unchanged ? current : next);
  if (unchanged) return null;
  const { row, column, sheetId } = basis.cell;
  const target = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
  return [{ name: "setCells", target, params: { cells: [[next]], expandTable: true } }];
}
