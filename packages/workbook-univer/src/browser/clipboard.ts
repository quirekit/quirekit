import type { WorkbookAddress, WorkbookDimensionAxis, WorkbookRange } from "@quirekit/workbook";
import { readGridClipboardEvent, usesGridInputClipboard, writeGridClipboardEvent } from "./clipboard/native-copy";
import { createGridCut, staleGridCut } from "./clipboard/cut";
import { isGridDrawingClipboard } from "./clipboard/drawings";
import { readClipboardTable } from "./clipboard/html/read";
import { createClipboardCapture } from "./clipboard/requests/capture";
import { createDrawingClipboardWriter } from "./clipboard/requests/drawing";
import { createClipboardRequests } from "./clipboard/requests/guard";
import { pasteBounds } from "./clipboard/requests/headings";
import { planGridClipboardPaste } from "./clipboard/plan";
import { writeGridSystemClipboard } from "./clipboard/system";
import type { GridClipboardSelection, GridDrawingClipboardAccess, GridPasteAction } from "./clipboard/types";
import { sourceGridCell } from "./row-view/coordinates";
import { isGridActiveArea } from "./selection/areas";
import type { WorkbookGridClipboardAction, WorkbookGridOptions } from "./types";

/**
 * @param options - Browser grid and write authority.
 * @param selection - Current active rectangle and selection kind.
 * @param isTextEditing - Whether the grid input proxy currently belongs to a visible editor.
 * @param objects - Local floating-object clipboard with the same native event ownership.
 * @returns Native and menu clipboard handlers with identical target checks.
 */
export function bindGridClipboard(options: WorkbookGridOptions, selection: () => GridClipboardSelection | null,
  isTextEditing?: () => boolean, objects?: GridDrawingClipboardAccess) {
  const { parent, workbook, onEdit, onError, onCopiedAxis } = options;
  const requests = createClipboardRequests(options, selection, isTextEditing);
  const { rows } = requests;
  const { capture } = createClipboardCapture(options, rows);
  const transfer = createGridCut(options, rows);

  /** @param action - Paste mode. @param target - Original destination and heading kind. @param data - Typed clipboard envelope.
   * @param text - Native text fallback. @param revision - Captured basis. @param html - External clipboard fragment. */
  function write(action: GridPasteAction, target: GridClipboardSelection, data: string, text: string, revision: number, html = "") {
    const range = pasteBounds(target);
    const cut = action === "paste" && transfer.read(data);
    if (cut) {
      if (options.filterView?.rowProjection?.(range.sheetId)) throw new Error("请切回默认视图后粘贴剪切的单元格。");
      return transfer.apply(cut, range, revision);
    }
    const table = data ? undefined : readClipboardTable(parent.ownerDocument, html);
    const commands = planGridClipboardPaste(action, data, table ?? text, workbook, range, options.appearance?.normal, rows(range.sheetId), options.filterView);
    transfer.cancel();
    objects?.transfer.clear();
    if (commands.length) return onEdit(commands, revision);
  }

  /** @param image - Raster from this paste. @param cell - Canonical destination. @param revision - Captured write basis.
   * @param valid - Rechecks gesture and selection after the host decodes a raster. */
  async function pasteImage(image: Blob, cell: WorkbookAddress, revision: number, valid: (revision: number) => boolean): Promise<void> {
    transfer.cancel();
    objects?.transfer.clear();
    await options.onPasteImage?.(image, cell, revision, () => valid(revision));
  }
  /** @param event - Copy or cut from the workbook selection.
   * @param retargeted - Whether the browser targeted an earlier field while the grid has focus. */
  function copy(event: ClipboardEvent, retargeted = false): void {
    if ((!retargeted && usesGridInputClipboard(event, isTextEditing?.() ?? true)) || !event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      if (!workbook.isOpen()) return;
      const copying = event.type === "copy";
      if (!copying && !workbook.isEditable()) return;
      requests.cancel();
      if (objects?.focused()) {
        const payload = objects.transfer.capture(!copying);
        if (!payload) return;
        writeGridClipboardEvent(parent.ownerDocument, event, payload);
        objects.transfer.store(payload);
        onCopiedAxis?.(undefined);
        transfer.cancel();
        return;
      }
      const target = selection();
      if (!target) return;
      const { range, axis } = target;
      const revision = workbook.revision;
      transfer.cancel();
      onCopiedAxis?.(copying && axis ? { range, revision, axis } : undefined);
      const cut = !copying;
      const payload = capture(range, cut, target);
      if (!payload) return;
      writeGridClipboardEvent(parent.ownerDocument, event, payload);
      objects?.transfer.clear();
      if (payload.cutToken) {
        transfer.reserve(payload.cutToken, revision);
        transfer.begin(payload.source, payload.data, revision);
      }
    } catch (error) { onError(error); }
  }

  /** @param event - Paste into the active workbook selection.
   * @param retargeted - Whether the browser targeted an earlier field while the grid has focus. */
  async function paste(event: ClipboardEvent, retargeted = false): Promise<void> {
    if ((!retargeted && usesGridInputClipboard(event, isTextEditing?.() ?? true)) || !event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = selection();
    if (!workbook.isEditable()) return;
    const live = requests.start();
    try {
      const clipboard = event.clipboardData, revision = workbook.revision;
      const { text, html, data, image } = readGridClipboardEvent(parent.ownerDocument, clipboard, !!options.onPasteImage);
      if (objects && isGridDrawingClipboard(data)) {
        const cell = target && sourceGridCell(options, target.cell ?? { sheetId: target.range.sheetId, row: target.range.startRow, column: target.range.startColumn });
        const range = cell ? { sheetId: cell.sheetId, startRow: cell.row, endRow: cell.row, startColumn: cell.column, endColumn: cell.column } : objects.nearby();
        if (range) await objects.transfer.paste(data, range, workbook.revision);
        return;
      }
      if (!target) return;
      if (target.ranges) throw new Error("粘贴需要一个连续的目标区域。");
      if (image) {
        const { sheetId, startRow: row, startColumn: column } = target.range;
        return await pasteImage(image, sourceGridCell(options, target.cell ?? { sheetId, row, column }), revision,
          requests.destination(live, target.range, target));
      }
      // Native text is captured during the event. Its target formats and validation can depend on an earlier input.
      const { range } = target;
      const pending = !data && !html && text && !clipboard.files.length && options.inputBeforePaste?.(revision);
      if (pending) {
        const valid = requests.destination(live, range, target);
        const committed = await pending;
        if (valid(committed)) await write("paste", target, data, text, committed);
      } else await write("paste", target, data, text, revision, html);
    } catch (error) { if (live()) onError(error); }
  }

  /** @param event - Firefox can target the previous text selection after focus returns to the grid. */
  function retargetedClipboard(event: ClipboardEvent): void {
    if (event.defaultPrevented || parent.ownerDocument.activeElement !== parent || (isTextEditing?.() ?? true) || event.composedPath().includes(parent)) return;
    if (event.type === "paste") void paste(event, true);
    else copy(event, true);
  }

  /** @param action - Explicitly requested clipboard operation. @param source - Captured workbook selection. @param revision - Captured revision.
   * @param axis - Whether copy came from a heading. @returns Completion of the browser clipboard operation. */
  async function execute(action: WorkbookGridClipboardAction, source: WorkbookRange, revision: number, axis?: WorkbookDimensionAxis): Promise<void> {
    if (!workbook.isOpen() || workbook.revision !== revision || action !== "copy" && !workbook.isEditable()) return;
    const live = requests.start();
    try {
      const displayed = options.filterView?.rowProjection?.(source.sheetId)?.displayAreas(source) ?? [source];
      if (displayed.length !== 1) throw new Error("此操作需要连续的显示区域，请重新选择单元格。");
      const range = displayed[0]!;
      const current = selection();
      const active = current && isGridActiveArea(current, range) ? current : undefined;
      const target = { ...active, range, axis: axis ?? active?.axis };
      if (target.ranges && action !== "copy" && action !== "cut") throw new Error("粘贴需要一个连续的目标区域。");
      if (action === "copy" || action === "cut") {
        transfer.cancel();
        onCopiedAxis?.(action === "copy" && target.axis ? { range: source, revision, axis: target.axis } : undefined);
        const sameView = requests.captureView(range.sheetId);
        const payload = capture(range, action === "cut", target);
        if (!payload) return;
        if (payload.cutToken) transfer.reserve(payload.cutToken, revision);
        await writeGridSystemClipboard(parent.ownerDocument, payload, action === "copy");
        if (!live()) return;
        objects?.transfer.clear();
        if (payload.cutToken && workbook.isOpen() && workbook.isEditable()) {
          if (workbook.revision !== revision || !sameView()) throw new Error(staleGridCut);
          transfer.begin(payload.source, payload.data, revision);
        }
        return;
      }
      const acceptsImage = action === "paste" && Boolean(options.onPasteImage);
      const valid = requests.destination(live, range, current);
      const payload = await requests.readPaste(action, range, acceptsImage, () => valid(revision));
      if (!payload || !valid(revision)) return;
      const { data, text, image, html } = payload;
      if (isGridDrawingClipboard(data)) {
        if (action === "paste") await objects?.transfer.paste(data, source, revision);
      } else if (image) {
        const cell = current?.cell ? sourceGridCell(options, current.cell)
          : { sheetId: source.sheetId, row: source.startRow, column: source.startColumn };
        await pasteImage(image, cell, revision, valid);
      } else await write(action, target, data, text, revision, html);
    } catch (error) { if (live()) onError(error); }
  }

  parent.addEventListener("copy", copy, true);
  parent.addEventListener("cut", copy, true);
  parent.addEventListener("paste", paste, true);
  for (const event of ["copy", "cut", "paste"] as const) parent.ownerDocument.addEventListener(event, retargetedClipboard, true);
  return {
    execute,
    executeDrawing: createDrawingClipboardWriter(options, requests, transfer.cancel, objects),
    /** Cancels any cut pending in this grid. */
    cancelCut() { requests.cancel(); transfer.cancel(); objects?.transfer.cancelCut(); },
    /** Releases browser clipboard events owned by this projection. */
    dispose(): void {
      requests.dispose();
      transfer.detach();
      objects?.transfer.clear();
      parent.removeEventListener("copy", copy, true);
      parent.removeEventListener("cut", copy, true);
      parent.removeEventListener("paste", paste, true);
      for (const event of ["copy", "cut", "paste"] as const) parent.ownerDocument.removeEventListener(event, retargetedClipboard, true);
    }
  };
}
