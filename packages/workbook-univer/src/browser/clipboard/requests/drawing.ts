import type { WorkbookGridOptions } from "../../types";
import { writeGridSystemClipboard } from "../system";
import type { GridDrawingClipboardAccess } from "../types";
import type { createClipboardRequests } from "./guard";

/** @param options - Mounted worksheet. @param requests - Shared clipboard gesture ownership.
 * @param cancelCellCut - Retires a previous cell cut once the drawing transfer is confirmed.
 * @param objects - Drawing selection and native transfer store.
 * @returns The menu and keyboard writer for selected drawings. */
export function createDrawingClipboardWriter(options: WorkbookGridOptions, requests: ReturnType<typeof createClipboardRequests>,
  cancelCellCut: () => void, objects?: GridDrawingClipboardAccess) {
  const { parent, workbook, onCopiedAxis, onError } = options;
  /** @param action - The requested drawing clipboard action.
   * @param keyboard - Whether the browser can fulfill the same request with a native event. */
  async function executeDrawing(action: "copy" | "cut", keyboard = false): Promise<void> {
    if (!objects || !workbook.isOpen() || action === "cut" && !workbook.isEditable()) return;
    const owner = parent.ownerDocument, browser = owner.defaultView;
    if (keyboard && (!browser?.ClipboardItem || !browser.navigator.clipboard?.write)) return;
    const live = requests.start();
    try {
      const payload = objects.transfer.capture(action === "cut");
      if (!payload) return;
      // Let the browser's default action take ownership first. Some browsers omit a cut event
      // when the focused grid has no DOM text selection, even when objects are selected.
      if (keyboard) {
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        if (!live() || !workbook.isOpen() || !workbook.isEditable() || workbook.revision !== payload.revision) return;
      }
      await writeGridSystemClipboard(owner, payload, false);
      if (!live()) return;
      objects.transfer.store(payload);
      onCopiedAxis?.(undefined);
      cancelCellCut();
    } catch (error) { if (live()) onError(error); }
  }

  return executeDrawing;
}
