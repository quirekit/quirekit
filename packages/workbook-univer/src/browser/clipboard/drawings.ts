import { workbookColumns, workbookRows, type WorkbookRange } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import type { WorkbookGridObject, WorkbookGridOptions } from "../types";
import type { GridDrawingClipboardSelection, GridDrawingTransfer } from "./types";

const drawingPrefix = "quirekit-drawings:";

/** @param envelope - Native typed clipboard data. @returns Whether the transfer is a drawing clipboard reference. */
export function isGridDrawingClipboard(envelope: string): boolean { return envelope.startsWith(drawingPrefix); }

/** @param options - Grid clipboard authority. @param captureSelection - Current drawing snapshot.
 * @param mark - Pending cut identity projection. @returns Clipboard ownership for one mounted workbook. */
export function createGridDrawingClipboard(options: WorkbookGridOptions, captureSelection: () => GridDrawingClipboardSelection | undefined,
  mark: (ids: readonly string[]) => void) {
  const { workbook, onEdit } = options;
  let stored: GridDrawingTransfer | undefined;
  let moving = false;
  let applying = false;

  /** Clears a pending move while retaining its copied content. */
  function cancelCut(): void {
    if (!moving) return;
    moving = false;
    mark([]);
  }

  return {
    /** @param cut - Whether to reserve a later move. @returns One snapshot and its browser clipboard reference. */
    capture(cut: boolean): GridDrawingTransfer | undefined {
      const selection = captureSelection();
      if (!selection) return;
      return { ...selection, cut, revision: workbook.revision, data: drawingPrefix + uuidv4() };
    },
    /** @param transfer - Content just written to the browser clipboard. */
    store(transfer: GridDrawingTransfer): void {
      cancelCut();
      stored = transfer;
      moving = transfer.cut && workbook.isOpen() && workbook.isEditable() && transfer.revision === workbook.revision;
      if (moving) mark(transfer.items.map(item => item.value.id));
    },
    /** Drops the stored object transfer once a new cell copy has replaced it. */
    clear(): void { cancelCut(); stored = undefined; },
    cancelCut,
    /** @param data - Exact clipboard reference. @param target - Cell at the requested destination.
     * @param revision - Destination basis before reading clipboard data. */
    async paste(data: string, target: WorkbookRange, revision: number): Promise<void> {
      const transfer = stored;
      if (data !== transfer?.data) throw new Error("绘图剪贴板已失效，请在当前工作簿中重新复制。");
      if (applying || !workbook.isOpen() || !workbook.isEditable()) return;
      if (moving && transfer.revision !== revision) {
        cancelCut();
        throw new Error("工作簿已更新，请重新剪切后粘贴。");
      }
      applying = true;
      try {
        const move = moving;
        const imageAssets = move ? [] : transfer.imageAssets.filter(asset => !workbook.imageAsset(asset.id));
        const accepted = await onEdit([move
          ? { name: "transferDrawings", target, params: { mode: "move", ids: transfer.items.map(item => item.value.id) } }
          : { name: "pasteDrawings", target, params: { captured: transfer.items, ...(imageAssets.length && { imageAssets }) } }], revision);
        if (move && accepted !== false && stored === transfer) cancelCut();
      } finally { applying = false; }
    }
  };
}

/** @param drawing - A focused object used as the paste base when no cell has focus.
 * @returns A nearby cell for duplicating drawings with the keyboard. */
export function gridDrawingPasteNear(drawing: WorkbookGridObject): WorkbookRange {
  const { sheetId, from } = drawing.anchor;
  const row = Math.min(from.row + 1, workbookRows - 1), column = Math.min(from.column + 1, workbookColumns - 1);
  return { sheetId, startRow: row, startColumn: column, endRow: row, endColumn: column };
}
