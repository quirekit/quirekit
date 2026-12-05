import { visibleWorkbookRowRanges, workbookFilterHidesRows, workbookRangeSize, workbookTransactionCellLimit,
  type WorkbookAddress, type WorkbookDimensionAxis, type WorkbookRange } from "@quirekit/workbook";
import { readGridNativeCopy, usesGridInputClipboard, workbookGridClipboardMime, writeGridClipboardEvent } from "./clipboard/native-copy";
import { createGridCut } from "./clipboard/cut";
import { isGridDrawingClipboard } from "./clipboard/drawings";
import { isGridClipboardImage, preferGridClipboardImage } from "./clipboard/image";
import { copyGridClipboard } from "./clipboard/payload";
import { planGridClipboardPaste } from "./clipboard/plan";
import { readGridSystemClipboard, writeGridSystemClipboard } from "./clipboard/system";
import type { GridDrawingClipboardAccess, GridPasteAction } from "./clipboard/types";
import { sourceGridCell, sourceGridStrips } from "./row-view/coordinates";
import { canCopyGridSelection, gridSelectionEditAreas, isGridActiveArea } from "./selection/areas";
import type { WorkbookGridClipboardAction, WorkbookGridOptions, WorkbookGridSelection } from "./types";

/**
 * @param options - Browser grid and write authority.
 * @param selection - Current active rectangle and selection kind.
 * @param isTextEditing - Whether the grid input proxy currently belongs to a visible editor.
 * @param objects - Local floating-object clipboard with the same native event ownership.
 * @returns Native and menu clipboard handlers with identical target checks.
 */
export function bindGridClipboard(options: WorkbookGridOptions, selection: () => (Pick<WorkbookGridSelection, "range" | "ranges" | "axis">
  & Partial<Pick<WorkbookGridSelection, "cell">>) | null,
  isTextEditing = () => true, objects?: GridDrawingClipboardAccess) {
  const { parent, workbook, onEdit, onError, onCopiedAxis } = options;
  /** @param sheetId - Clipboard worksheet. @returns Its effective filter mask, including the user's current view. */
  const rows = (sheetId: string) => options.filterView?.rows(sheetId) ?? workbook.filteredRows(sheetId);
  const transfer = createGridCut(options, rows);
  let clipboardWrite = 0;

  /** @param range - Target rectangle. @param cut - Whether removal follows a successful copy. @param selected - Current full selection.
   * @returns Native and typed formats with exactly the copied rows. */
  function capture(range: WorkbookRange, cut: boolean, selected?: Pick<WorkbookGridSelection, "range" | "ranges">) {
    const filter = rows(range.sheetId);
    if (cut && options.filterView?.rowProjection?.(range.sheetId)?.affects(range)) {
      throw new Error("剪切涉及个人排序，请切回默认视图后剪切。");
    }
    if (selected?.ranges) {
      if (cut) throw new Error("剪切需要一个连续的选区。");
      if (!canCopyGridSelection(selected)) throw new Error("请选择具有相同列范围的区域进行复制。");
      const bands = [...gridSelectionEditAreas(selected, filter)].sort((a, b) => a.startRow - b.startRow);
      return bands.length ? copyGridClipboard(bands.flatMap(band => sourceGridStrips(options.filterView, band)), workbook, workbookTransactionCellLimit, { normal: options.appearance?.normal }) : undefined;
    }
    if (cut && workbookRangeSize(range) > workbookTransactionCellLimit / 2) throw new Error("请选择较小的区域剪切。");
    if (cut && workbookFilterHidesRows(range, filter)) throw new Error("剪切区域包含筛选隐藏的行，请选择连续可见的区域。");
    const ranges = visibleWorkbookRowRanges(range, filter);
    return ranges.length ? copyGridClipboard(ranges.flatMap(band => sourceGridStrips(options.filterView, band)), workbook, workbookTransactionCellLimit, { cut, normal: options.appearance?.normal }) : undefined;
  }

  /** @param range - Copied selection. @param revision - Its current workbook revision.
   * @param axis - Whole-band source for insert, if copied. @returns Whether the system payload exceeds the dense clipboard limit. */
  function recordCopy(range: WorkbookRange, revision: number, axis?: WorkbookDimensionAxis): boolean {
    onCopiedAxis?.(axis ? { axis, range, revision } : undefined);
    return Boolean(axis && onCopiedAxis && workbookRangeSize(range) > workbookTransactionCellLimit);
  }

  /** @param action - Paste mode. @param range - Original destination. @param data - Typed clipboard envelope.
   * @param text - Native text fallback. @param revision - Captured basis. */
  function write(action: GridPasteAction, range: WorkbookRange, data: string, text: string, revision: number) {
    const cut = action === "paste" && transfer.read(data);
    if (cut) {
      if (options.filterView?.rowProjection?.(range.sheetId)) throw new Error("请切回默认视图后粘贴剪切的单元格。");
      return transfer.apply(cut, range, revision);
    }
    transfer.cancel();
    objects?.transfer.clear();
    const commands = planGridClipboardPaste(action, data, text, workbook, range, options.appearance?.normal, rows(range.sheetId), options.filterView);
    if (commands.length) return onEdit(commands, revision);
  }

  /** @param image - Raster from this paste. @param cell - Canonical destination. @param revision - Captured write basis. */
  async function pasteImage(image: Blob, cell: WorkbookAddress, revision: number): Promise<void> {
    transfer.cancel();
    objects?.transfer.clear();
    await options.onPasteImage?.(image, cell, revision);
  }
  /** @param event - Copy or cut from the workbook selection.
   * @param retargeted - Whether the browser targeted an earlier field while the grid has focus. */
  function copy(event: ClipboardEvent, retargeted = false): void {
    if ((!retargeted && usesGridInputClipboard(event, isTextEditing())) || !event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      if (!workbook.isOpen()) return;
      const copying = event.type === "copy";
      if (!copying && !workbook.isEditable()) return;
      clipboardWrite++;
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
      if (recordCopy(range, revision, copying ? axis : undefined)) return;
      transfer.cancel();
      const cut = !copying;
      const payload = capture(range, cut, target);
      if (!payload) return;
      writeGridClipboardEvent(parent.ownerDocument, event, payload);
      objects?.transfer.clear();
      if (cut) transfer.begin(range, payload.data, revision);
    } catch (error) { onError(error); }
  }

  /** @param event - Paste into the active workbook selection.
   * @param retargeted - Whether the browser targeted an earlier field while the grid has focus. */
  async function paste(event: ClipboardEvent, retargeted = false): Promise<void> {
    if ((!retargeted && usesGridInputClipboard(event, isTextEditing())) || !event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = selection();
    if (!workbook.isEditable()) return;
    try {
      const clipboard = event.clipboardData, revision = workbook.revision;
      const text = clipboard.getData("text/plain"), typed = clipboard.getData(workbookGridClipboardMime);
      const html = typed ? "" : clipboard.getData("text/html");
      const data = typed || readGridNativeCopy(parent.ownerDocument, html, text);
      if (objects && isGridDrawingClipboard(data)) {
        const cell = target && sourceGridCell(options, target.cell ?? { sheetId: target.range.sheetId, row: target.range.startRow, column: target.range.startColumn });
        const range = cell ? { sheetId: cell.sheetId, startRow: cell.row, endRow: cell.row, startColumn: cell.column, endColumn: cell.column } : objects.nearby();
        if (range) await objects.transfer.paste(data, range, workbook.revision);
        return;
      }
      if (!target) return;
      if (target.ranges) throw new Error("粘贴需要一个连续的目标区域。");
      if (options.onPasteImage && clipboard.files.length && preferGridClipboardImage(data, text, html)) {
        const image = Array.from(clipboard.files).find(file => isGridClipboardImage(file.type));
        if (image) {
          const { sheetId, startRow: row, startColumn: column } = target.range;
          return await pasteImage(image, sourceGridCell(options, target.cell ?? { sheetId, row, column }), revision);
        }
      }
      await write("paste", target.range, data, text, revision);
    } catch (error) { onError(error); }
  }

  /** @param event - Firefox can target the previous text selection after focus returns to the grid. */
  function retargetedClipboard(event: ClipboardEvent): void {
    if (event.defaultPrevented || parent.ownerDocument.activeElement !== parent || isTextEditing() || event.composedPath().includes(parent)) return;
    if (event.type === "paste") void paste(event, true);
    else copy(event, true);
  }

  /** @param revision - Original selection revision. @returns Whether the same session can still publish its clipboard edit. */
  function canWrite(revision: number): boolean { return workbook.isOpen() && workbook.isEditable() && workbook.revision === revision; }

  /** @param action - Explicitly requested clipboard operation. @param source - Captured workbook selection. @param revision - Captured revision.
   * @param axis - Whether copy came from a heading. @returns Completion of the browser clipboard operation. */
  async function execute(action: WorkbookGridClipboardAction, source: WorkbookRange, revision: number, axis?: WorkbookDimensionAxis): Promise<void> {
    if (!workbook.isOpen() || workbook.revision !== revision || action !== "copy" && !workbook.isEditable()) return;
    if ((action === "copy" || action === "cut") && recordCopy(source, revision, action === "copy" ? axis : undefined)) return;
    try {
      const displayed = options.filterView?.rowProjection?.(source.sheetId)?.displayAreas(source) ?? [source];
      if (displayed.length !== 1) throw new Error("此操作需要连续的显示区域，请重新选择单元格。");
      const range = displayed[0]!;
      const current = selection();
      const target = current?.ranges && isGridActiveArea(current, range) ? current : undefined;
      if (target && action !== "copy" && action !== "cut") throw new Error("粘贴需要一个连续的目标区域。");
      const filter = rows(range.sheetId);
      if (action === "copy" || action === "cut") {
        const payload = capture(range, action === "cut", target);
        if (!payload) return;
        const write = ++clipboardWrite;
        await writeGridSystemClipboard(parent.ownerDocument, payload, action === "copy");
        if (write !== clipboardWrite) return;
        objects?.transfer.clear();
        transfer.cancel();
        if (action === "cut" && canWrite(revision) && filter === rows(range.sheetId)) transfer.begin(range, payload.data, revision);
        return;
      }
      const acceptsImage = action === "paste" && Boolean(options.onPasteImage);
      const projection = acceptsImage ? options.filterView?.rowProjection?.(source.sheetId) : undefined;
      const { data, text, image } = await readGridSystemClipboard(parent.ownerDocument, acceptsImage);
      if (canWrite(revision) && filter === rows(range.sheetId)) {
        if (isGridDrawingClipboard(data)) {
          if (action === "paste") await objects?.transfer.paste(data, source, revision);
        } else if (image) {
          if (projection !== options.filterView?.rowProjection?.(source.sheetId)) throw new Error("读取剪贴板期间工作簿或筛选视图已更新，请重新选择目标后粘贴。");
          const cell = current?.cell && isGridActiveArea(current, range) ? sourceGridCell(options, current.cell)
            : { sheetId: source.sheetId, row: source.startRow, column: source.startColumn };
          await pasteImage(image, cell, revision);
        } else await write(action, range, data, text, revision);
      }
      else if (workbook.isOpen() && workbook.isEditable()) throw new Error("读取剪贴板期间工作簿或筛选视图已更新，请重新选择目标后粘贴。");
    } catch (error) { onError(error); }
  }

  /** @param action - The requested drawing clipboard action.
   * @param keyboard - Whether the browser can fulfill the same request with a native event. */
  async function executeDrawing(action: "copy" | "cut", keyboard = false): Promise<void> {
    if (!objects || !workbook.isOpen() || action === "cut" && !workbook.isEditable()) return;
    const owner = parent.ownerDocument, browser = owner.defaultView;
    if (keyboard && (!browser?.ClipboardItem || !browser.navigator.clipboard?.write)) return;
    try {
      const payload = objects.transfer.capture(action === "cut");
      if (!payload) return;
      const write = ++clipboardWrite;
      // Let the browser's default action take ownership first. Some browsers omit a cut event
      // when the focused grid has no DOM text selection, even when objects are selected.
      if (keyboard) {
        await new Promise<void>(resolve => setTimeout(resolve, 0));
        if (write !== clipboardWrite || !canWrite(payload.revision)) return;
      }
      await writeGridSystemClipboard(owner, payload, false);
      if (write !== clipboardWrite) return;
      objects.transfer.store(payload);
      onCopiedAxis?.(undefined);
      transfer.cancel();
    } catch (error) { onError(error); }
  }

  parent.addEventListener("copy", copy, true);
  parent.addEventListener("cut", copy, true);
  parent.addEventListener("paste", paste, true);
  for (const event of ["copy", "cut", "paste"] as const) parent.ownerDocument.addEventListener(event, retargetedClipboard, true);
  return {
    execute,
    executeDrawing,
    /** Cancels any cut pending in this grid. */
    cancelCut() { clipboardWrite++; transfer.cancel(); objects?.transfer.cancelCut(); },
    /** Releases browser clipboard events owned by this projection. */
    dispose(): void {
      clipboardWrite++;
      transfer.cancel();
      objects?.transfer.clear();
      parent.removeEventListener("copy", copy, true);
      parent.removeEventListener("cut", copy, true);
      parent.removeEventListener("paste", paste, true);
      for (const event of ["copy", "cut", "paste"] as const) parent.ownerDocument.removeEventListener(event, retargetedClipboard, true);
    }
  };
}
