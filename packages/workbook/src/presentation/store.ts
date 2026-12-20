import type { WorkbookSelectionVisibility } from "./selection/types";
import { WorkbookError } from "../model/error";
import { validateWorkbookAddress, workbookColumns, workbookRangeSize, workbookRows } from "../model/range";
import type { WorkbookAddress, WorkbookCellChange, WorkbookRange, WorkbookPresentationMetadata, WorkbookSnapshot } from "../model/types";
import { indexWorkbookAlignment } from "./alignment/selection";
import { cellAlignment } from "./alignment/totals";
import { copyWorkbookCellFormat, resolveWorkbookCellFormat, sourceWorkbookStyleId } from "./format";
import { indexWorkbookSelectionFont, workbookCellFont, workbookFontSelectionFields } from "./selection/font";
import { sourceWorkbookCellAppearance } from "./table/styles/source";
import type { WorkbookAppearance, WorkbookCellFormat, WorkbookSelectionAlignment, WorkbookSelectionFont, WorkbookSheetAppearance, WorkbookStoredFormat } from "./types";

/** @param address - Zero-based position in a verified sheet. @returns Compact key for a sparse map. */
function keyOf({ row, column }: Pick<WorkbookAddress, "row" | "column">): number { return row * workbookColumns + column; }

/**
 * @param snapshot - Authored inputs and sparse format overrides.
 * @param appearance - Retained source presentation at the current positions.
 * @returns Format storage published alongside each input revision.
 */
export function createWorkbookFormatStore(snapshot: WorkbookSnapshot, appearance: () => WorkbookAppearance | undefined) {
  const sheets = new Map(snapshot.sheets.map(sheet => {
    const cells = new Map<number, WorkbookCellFormat>();
    for (const entry of sheet.formats ?? []) {
      validateWorkbookAddress(entry);
      const key = keyOf(entry);
      if (cells.has(key)) throw new WorkbookError("invalid-input", `Duplicate cell format in ${sheet.name}.`);
      const format = copyWorkbookCellFormat(entry.format);
      if (format) cells.set(key, format);
    }
    return [sheet.id, cells] as const;
  }));
  let alignment: {
    sheetId: string;
    source: WorkbookAppearance | undefined;
    view: WorkbookSelectionVisibility;
    read: ReturnType<typeof indexWorkbookAlignment>;
  } | undefined;
  let font: {
    sheetId: string;
    source: WorkbookAppearance | undefined;
    view: WorkbookSelectionVisibility;
    read: ReturnType<typeof indexWorkbookSelectionFont>;
  } | undefined;
  const lastFormatCells = new Map<string, { source: WorkbookSheetAppearance["cellStyles"] | undefined; cell: WorkbookAddress | null }>();

  /** @param address - Stable cell address. @returns Independent overrides or the source formatting. */
  function get(address: WorkbookAddress): WorkbookCellFormat | null {
    return sheets.get(address.sheetId)?.get(keyOf(address)) ?? null;
  }

  /** @param address - Stable cell address. @returns Resolved style including any imported defaults. */
  function resolve(address: WorkbookAddress) {
    return resolveWorkbookCellFormat(sourceWorkbookCellAppearance(appearance(), address), get(address));
  }

  return {
    get, resolve,
    /** @param sheetId - Current worksheet. @returns The bottom-right bounds of explicit cell styles, if any. */
    lastCell(sheetId: string): WorkbookAddress | null {
      const source = appearance()?.sheets.get(sheetId)?.cellStyles;
      const cached = lastFormatCells.get(sheetId);
      if (cached && cached.source === source) return cached.cell;

      // Stored overrides and native style references are sparse. Row and column defaults cover no explicit cells.
      let row = -1, column = -1;
      for (const key of sheets.get(sheetId)?.keys() ?? []) {
        row = Math.max(row, Math.floor(key / workbookColumns));
        column = Math.max(column, key % workbookColumns);
      }
      for (const [index, styles] of Object.entries(source ?? {})) {
        const nativeRow = Number(index);
        if (!Number.isInteger(nativeRow) || nativeRow < 0 || nativeRow >= workbookRows) continue;
        for (const [position, style] of Object.entries(styles)) {
          const nativeColumn = Number(position);
          if (!(style > 0) || !Number.isInteger(nativeColumn) || nativeColumn < 0 || nativeColumn >= workbookColumns) continue;
          row = Math.max(row, nativeRow);
          column = Math.max(column, nativeColumn);
        }
      }
      const cell = row < 0 ? null : Object.freeze({ sheetId, row, column });
      lastFormatCells.set(sheetId, { source, cell });
      return cell;
    },
    /** @param range - Verified selection in one worksheet. @param view - Current visible rows and columns.
     * @returns Common modes in both directions, or a mixed result in the differing directions. */
    readAlignment(range: WorkbookRange, view: WorkbookSelectionVisibility): WorkbookSelectionAlignment {
      if (workbookRangeSize(range) === 1) {
        if (view.rows.has(range.startRow) || view.columns.has(range.startColumn)) return { horizontal: "mixed", vertical: "mixed", indent: "mixed" };
        return cellAlignment(resolve({ sheetId: range.sheetId, row: range.startRow, column: range.startColumn }));
      }
      const source = appearance();
      if (alignment?.sheetId !== range.sheetId || alignment.source !== source || alignment.view !== view) {
        const read = indexWorkbookAlignment(range.sheetId, source, sheets.get(range.sheetId), view);
        alignment = { sheetId: range.sheetId, source, view, read };
      }
      return alignment.read(range);
    },
    /** @param range - Verified selection in one sheet. @param view - Current visible rows and columns.
     * @returns Common font and fill properties, or null when no targets are visible. */
    readSelectionFont(range: WorkbookRange, view: WorkbookSelectionVisibility): WorkbookSelectionFont | null {
      const source = appearance();
      if (workbookRangeSize(range) === 1) {
        if (view.rows.has(range.startRow) || view.columns.has(range.startColumn)) return null;
        const address = { sheetId: range.sheetId, row: range.startRow, column: range.startColumn };
        return workbookCellFont(source?.styles[sourceWorkbookStyleId(source, address)] ?? source?.normal, get(address));
      }
      if (font?.sheetId !== range.sheetId || font.source !== source || font.view !== view) {
        const read = indexWorkbookSelectionFont(range.sheetId, source, sheets.get(range.sheetId), view);
        font = { sheetId: range.sheetId, source, view, read };
      }
      return font.read(range);
    },
    /** @param changes - Signals that have already passed final transaction validation. */
    apply(changes: readonly WorkbookCellChange[]): void {
      for (const { address, format } of changes) {
        if (!format) continue;
        if (alignment?.sheetId === address.sheetId && (format.before?.horizontal !== format.after?.horizontal
          || format.before?.vertical !== format.after?.vertical || format.before?.indent !== format.after?.indent)) alignment = undefined;
        if (font?.sheetId === address.sheetId && workbookFontSelectionFields.some(field =>
          format.before?.[field] !== format.after?.[field])) font = undefined;
        const sheet = sheets.get(address.sheetId)!;
        const key = keyOf(address);
        if (sheet.has(key) !== Boolean(format.after)) lastFormatCells.delete(address.sheetId);
        if (format.after) sheet.set(key, format.after);
        else sheet.delete(key);
      }
    },
    /** @param content - A detached input checkpoint. @returns Checkpoint at the same revision with sparse formats. */
    checkpoint<Checkpoint extends WorkbookPresentationMetadata>(content: Checkpoint): Checkpoint {
      return { ...content, sheets: content.sheets.map(sheet => {
        const overrides = sheets.get(sheet.id);
        if (!overrides?.size) return sheet;
        const formats: WorkbookStoredFormat[] = [...overrides].sort(([a], [b]) => a - b).map(([key, format]) => ({
          row: Math.floor(key / workbookColumns), column: key % workbookColumns, format
        }));
        return { ...sheet, formats };
      }) };
    }
  };
}
