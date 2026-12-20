import type { WorkbookRange } from "@quirekit/workbook";
import { isGridActiveArea } from "../../selection/areas";
import type { WorkbookGridOptions } from "../../types";
import { readGridClipboardEvent } from "../native-copy";
import { readGridSystemClipboard } from "../system";
import type { GridClipboardContent, GridClipboardSelection, GridPasteAction } from "../types";

/** @param before - Filter mask captured at the gesture. @param after - Current mask.
 * @returns Whether the same worksheet rows are filtered, even after remounting a view's data. */
function sameRows(before: readonly number[], after: readonly number[]): boolean {
  return before === after || before.length === after.length && before.every((row, index) => row === after[index]);
}

/** @param options - Mounted grid. @param selection - Live displayed target.
 * @param editing - Whether the inline editor currently owns keyboard input.
 * @returns Ownership and destination checks for clipboard operations that cross an asynchronous boundary. */
export function createClipboardRequests(options: WorkbookGridOptions, selection: () => GridClipboardSelection | null,
  editing?: () => boolean) {
  const { workbook, filterView, onError } = options;
  let generation = 0, disposed = false;
  let prompt: AbortController | undefined;

  /** Supersede both an in-flight browser read and any outstanding paste gesture. */
  function cancel(): void {
    generation++;
    prompt?.abort();
    prompt = undefined;
  }

  /** @param action - Original menu choice. @param range - Displayed destination.
   * @param allowImage - Whether a raster can be pasted. @param valid - Current target and revision check.
   * @returns A system transfer or the user's next explicit paste in the prompt. */
  async function readPaste(action: GridPasteAction, range: WorkbookRange, allowImage: boolean, valid: () => boolean) {
    const owner = options.parent.ownerDocument;
    const { requestPaste } = options;
    try {
      return await readGridSystemClipboard(owner, allowImage);
    } catch (error) {
      const denied = error && typeof error === "object" && "name" in error && error.name === "NotAllowedError";
      if (!requestPaste || (!denied && owner.defaultView?.navigator.clipboard)) throw error;
      if (!valid()) return;
    }
    // Only a new native paste can authorize a read. The latest local copy might no longer be on the clipboard.
    const controller = new AbortController();
    prompt = controller;
    const { signal } = controller;
    try {
      return await new Promise<GridClipboardContent | undefined>((resolve, reject) => {
        signal.addEventListener("abort", () => resolve(undefined), { once: true });
        requestPaste(action, range, data => {
          if (signal.aborted) return;
          try { resolve(data ? readGridClipboardEvent(owner, data, allowImage) : undefined); }
          catch (error) { reject(error); }
          controller.abort();
        }, signal);
      });
    } finally {
      controller.abort();
      if (prompt === controller) prompt = undefined;
    }
  }

  /** @param sheetId - Target worksheet. @returns Current physical rows hidden by filters. */
  const rows = (sheetId: string) => filterView?.rows(sheetId) ?? workbook.filteredRows(sheetId);

  /** @returns A check for this request, invalidated by another clipboard gesture, Escape or unmount. */
  function start(): () => boolean {
    cancel();
    const id = generation;
    return () => !disposed && generation === id;
  }

  /** @param sheetId - Worksheet at the start of the gesture.
   * @returns Whether the displayed positions still refer to the captured physical rows. */
  function captureView(sheetId: string): () => boolean {
    const hidden = rows(sheetId);
    const order = filterView?.rowProjection?.(sheetId);
    return () => order === filterView?.rowProjection?.(sheetId) && sameRows(hidden, rows(sheetId));
  }

  /** @param live - Request ownership. @param range - Single displayed area captured before the read.
   * @param captured - Focused cell and heading information at the same instant.
   * @returns A check to run after the system read and again before publishing a decoded image. */
  function destination(live: () => boolean, range: WorkbookRange, captured: GridClipboardSelection | null) {
    const sameView = captureView(range.sheetId);
    return (revision: number): boolean => {
      if (!live() || !workbook.isOpen() || !workbook.isEditable()) return false;
      if (revision !== workbook.revision || !sameView()) {
        onError(new Error("读取剪贴板期间工作簿或筛选视图已更新，请重新选择目标后粘贴。"));
        return false;
      }
      const current = selection();
      if (!current || current.ranges || !isGridActiveArea(current, range) || current.axis !== captured?.axis
        || current.cell?.row !== captured?.cell?.row || current.cell?.column !== captured?.cell?.column || editing?.()) {
        onError(new Error("读取剪贴板期间选区已变化，请重新选择目标后粘贴。"));
        return false;
      }
      return true;
    };
  }

  return {
    start, rows, captureView, destination, readPaste,
    /** Withdraws the right to publish any outstanding browser read or write. */
    cancel,
    /** Prevents late clipboard results from reaching a replacement grid. */
    dispose() { disposed = true; cancel(); }
  };
}
