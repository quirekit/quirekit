import { formatWorkbookRange, workbookFilterHidesRows, workbookRangeContains, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { placeClipboardMatrix } from "./placement/geometry";
import type { GridClipboardCut } from "./types";
import type { WorkbookGridOptions } from "../types";

export const staleGridCut = "工作簿已更新，请重新剪切后粘贴。";

// Structural edits replace the grid while the clipboard survives. Keep only the identity, never the cells or a view.
const cutOrigins = new WeakMap<WorkbookSession, { token: string; revision: number }>();

/** @param workbook - Destination session.
 * @param token - Cut identity carried by the typed clipboard.
 * @param regular - A regular paste must go through the live move, even when the revision has not changed. */
export function checkGridCutFallback(workbook: WorkbookSession, token: string, regular: boolean): void {
  const origin = cutOrigins.get(workbook);
  if (origin?.token === token && (regular || origin.revision !== workbook.revision)) throw new Error(staleGridCut);
}

/** @param options - Active browser grid and native workbook. @param rows - Filter presented to this editor.
 * @returns The single pending move owned by this mounted workbook. */
export function createGridCut(options: WorkbookGridOptions, rows: (sheetId: string) => readonly number[]) {
  const { workbook, onEdit, onPendingCut } = options;
  let pending: GridClipboardCut | undefined;
  let applying: GridClipboardCut | undefined;

  /** Release the projection without turning a pending or outdated move into an ordinary copy. */
  function detach(): void {
    if (!pending) return;
    pending = undefined;
    onPendingCut?.(undefined);
  }

  /** Explicit cancellation or a completed move permits ordinary clipboard reuse. */
  function cancel(): void {
    cutOrigins.delete(workbook);
    detach();
  }

  return {
    /** @param token - Identity of the native cut being written. @param revision - Source revision. */
    reserve(token: string, revision: number): void { cutOrigins.set(workbook, { token, revision }); },
    /** @param source - Source worksheet range. @param data - Exact representation placed on the clipboard.
     * @param revision - Revision represented by the transfer. */
    begin(source: WorkbookRange, data: string, revision: number): void {
      pending = { source, data, revision };
      onPendingCut?.(source);
    },
    cancel, detach,
    /** @param data - Clipboard data with its original trusted marker. @returns Matching local move, if any. */
    read(data: string): GridClipboardCut | undefined { return data && data === pending?.data ? pending : undefined; },
    /** @param cut - Verified local source. @param selection - Current destination.
     * @param revision - Destination revision when the paste request started. */
    async apply(cut: GridClipboardCut, selection: WorkbookRange, revision: number): Promise<void> {
      if (cut !== pending || applying) return;
      if (cut.revision !== revision || revision !== workbook.revision) {
        detach();
        throw new Error(staleGridCut);
      }
      const { source } = cut;
      if (options.filterView?.rowProjection?.(source.sheetId)?.affects(source)) {
        throw new Error("剪切来源已按个人视图排序，请将原工作表切回默认视图后再粘贴。");
      }
      if (workbookFilterHidesRows(source, rows(source.sheetId))) throw new Error("剪切来源已包含筛选隐藏的行。");
      if (workbook.hasHiddenDimensions(source)) throw new Error("剪切区域含隐藏或折叠的行列，请选择连续可见的区域。");
      const { range } = placeClipboardMatrix(workbook, selection, source.endRow - source.startRow + 1,
        source.endColumn - source.startColumn + 1, "cut", rows(selection.sheetId));
      if (workbookRangeContains(source, range)) { cancel(); return; }
      applying = cut;
      try {
        const accepted = await onEdit([{ name: "moveCells", target: range,
          params: { sourceSheetId: source.sheetId, source: formatWorkbookRange(source) } }], revision);
        if (accepted !== false && cut === pending) cancel();
      } finally { if (applying === cut) applying = undefined; }
    }
  };
}
