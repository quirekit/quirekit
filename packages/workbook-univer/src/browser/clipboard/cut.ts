import { formatWorkbookRange, workbookFilterHidesRows, workbookRangeContains, type WorkbookRange } from "@quirekit/workbook";
import { placeClipboardMatrix } from "./geometry";
import type { GridClipboardCut } from "./types";
import type { WorkbookGridOptions } from "../types";

/** @param options - Active browser grid and native workbook. @param rows - Filter presented to this editor.
 * @returns The single pending move owned by this mounted workbook. */
export function createGridCut(options: WorkbookGridOptions, rows: (sheetId: string) => readonly number[]) {
  const { workbook, onEdit, onPendingCut } = options;
  let pending: GridClipboardCut | undefined;
  let applying: GridClipboardCut | undefined;

  /** Cancels only the in-workbook move. Native clipboard data remains available for a regular paste. */
  function cancel(): void {
    if (!pending) return;
    pending = undefined;
    onPendingCut?.(undefined);
  }

  return {
    /** @param source - Source worksheet range. @param data - Exact representation placed on the clipboard.
     * @param revision - Revision represented by the transfer. */
    begin(source: WorkbookRange, data: string, revision: number): void {
      pending = { source, data, revision };
      onPendingCut?.(source);
    },
    cancel,
    /** @param data - Clipboard data with its original trusted marker. @returns Matching local move, if any. */
    read(data: string): GridClipboardCut | undefined { return data && data === pending?.data ? pending : undefined; },
    /** @param cut - Verified local source. @param selection - Current destination.
     * @param revision - Destination revision when the paste request started. */
    async apply(cut: GridClipboardCut, selection: WorkbookRange, revision: number): Promise<void> {
      if (cut !== pending || applying) return;
      if (cut.revision !== revision || revision !== workbook.revision) {
        cancel();
        throw new Error("工作簿已更新，请重新剪切后粘贴。");
      }
      const { source } = cut;
      if (workbookFilterHidesRows(source, rows(source.sheetId))) throw new Error("剪切来源已包含筛选隐藏的行。");
      const { range } = placeClipboardMatrix(workbook, selection, source.endRow - source.startRow + 1,
        source.endColumn - source.startColumn + 1, false, rows(selection.sheetId));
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
