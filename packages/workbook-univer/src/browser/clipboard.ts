import { visibleWorkbookRowRanges, workbookFilterHidesRows, workbookRangeSize, workbookTransactionCellLimit,
  type WorkbookDimensionAxis, type WorkbookRange } from "@quirekit/workbook";
import { markGridNativeClipboard, rememberGridNativeCopy, readGridNativeClipboardItem, readGridNativeCopy } from "./clipboard/native-copy";
import { createGridCut } from "./clipboard/cut";
import { copyGridClipboard, gridClipboardLimit } from "./clipboard/payload";
import { planGridClipboardPaste } from "./clipboard/plan";
import type { GridPasteAction } from "./clipboard/types";
import { sourceGridStrips } from "./row-view/coordinates";
import { canCopyGridSelection, gridSelectionEditAreas, isGridActiveArea } from "./selection/areas";
import type { WorkbookGridClipboardAction, WorkbookGridOptions, WorkbookGridSelection } from "./types";

const quireClipboard = "application/x-quirekit-workbook";
const webQuireClipboard = "web " + quireClipboard;

/**
 * @param event - Native clipboard event.
 * @param editing - Whether the native cell editor is displaying the current draft.
 * @returns Whether the native cell editor or a field should manage its own clipboard.
 */
function nativeInput(event: ClipboardEvent, editing: boolean): boolean {
  return event.composedPath().some(item => item instanceof HTMLElement &&
    (editing && item.isContentEditable || item instanceof HTMLInputElement || item instanceof HTMLTextAreaElement));
}

/**
 * @param options - Browser grid and write authority.
 * @param selection - Current active rectangle and selection kind.
 * @param isTextEditing - Whether the grid input proxy currently belongs to a visible editor.
 * @returns Native and menu clipboard handlers with identical target checks.
 */
export function bindGridClipboard(options: WorkbookGridOptions, selection: () => Pick<WorkbookGridSelection, "range" | "ranges" | "axis"> | null,
  isTextEditing = () => true) {
  const { parent, workbook, onEdit, onError, onCopiedAxis } = options;
  /** @param sheetId - Clipboard worksheet. @returns Its effective filter mask, including the user's current view. */
  const rows = (sheetId: string) => options.filterView?.rows(sheetId) ?? workbook.filteredRows(sheetId);
  const transfer = createGridCut(options, rows);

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
    const commands = planGridClipboardPaste(action, data, text, workbook, range, options.appearance?.normal, rows(range.sheetId), options.filterView);
    if (commands.length) return onEdit(commands, revision);
  }
  /**
   * @param event - Copy or cut from the workbook selection.
   */
  function copy(event: ClipboardEvent): void {
    if (nativeInput(event, isTextEditing()) || !event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    try {
      const target = selection();
      if (!target || !workbook.isOpen()) return;
      const { range, axis } = target;
      const revision = workbook.revision;
      const copying = event.type === "copy";
      if (recordCopy(range, revision, copying ? axis : undefined)) return;
      if (!copying && !workbook.isEditable()) return;
      transfer.cancel();
      const cut = !copying;
      const payload = capture(range, cut, target);
      if (!payload) return;
      event.clipboardData.setData("text/plain", payload.text);
      event.clipboardData.setData(quireClipboard, payload.data);
      if (event.isTrusted) rememberGridNativeCopy(parent.ownerDocument, event.clipboardData, payload);
      if (cut) transfer.begin(range, payload.data, revision);
    } catch (error) { onError(error); }
  }

  /** @param event - Paste into the active workbook selection. */
  async function paste(event: ClipboardEvent): Promise<void> {
    if (nativeInput(event, isTextEditing()) || !event.clipboardData) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = selection();
    if (!target || !workbook.isEditable()) return;
    try {
      if (target.ranges) throw new Error("粘贴需要一个连续的目标区域。");
      const text = event.clipboardData.getData("text/plain");
      const data = event.clipboardData.getData(quireClipboard) || readGridNativeCopy(parent.ownerDocument, event.clipboardData.getData("text/html"), text);
      await write("paste", target.range, data, text, workbook.revision);
    } catch (error) { onError(error); }
  }

  /** @param revision - Original selection revision. @returns Whether the same session can still publish its clipboard edit. */
  function canWrite(revision: number): boolean { return workbook.isOpen() && workbook.isEditable() && workbook.revision === revision; }

  /** @param action - Explicitly requested clipboard operation. @param source - Captured workbook selection. @param revision - Captured revision.
   * @param axis - Whether copy came from a heading. @returns Completion of the browser clipboard operation. */
  async function execute(action: WorkbookGridClipboardAction, source: WorkbookRange, revision: number, axis?: WorkbookDimensionAxis): Promise<void> {
    const owner = parent.ownerDocument.defaultView;
    const clipboard = owner?.navigator.clipboard;
    const Item = owner?.ClipboardItem;
    if (!workbook.isOpen() || workbook.revision !== revision || action !== "copy" && !workbook.isEditable()) return;
    if ((action === "copy" || action === "cut") && recordCopy(source, revision, action === "copy" ? axis : undefined)) return;
    try {
      const displayed = options.filterView?.rowProjection?.(source.sheetId)?.displayAreas(source) ?? [source];
      if (displayed.length !== 1) throw new Error("此操作需要连续的显示区域，请重新选择单元格。");
      const range = displayed[0]!;
      const current = selection();
      const target = current?.ranges && isGridActiveArea(current, range) ? current : undefined;
      if (target && action !== "copy" && action !== "cut") throw new Error("粘贴需要一个连续的目标区域。");
      if (!clipboard) throw new Error("浏览器未提供剪贴板访问，请在网格内使用复制或粘贴快捷键。");
      const filter = rows(range.sheetId);
      if (action === "copy" || action === "cut") {
        const payload = capture(range, action === "cut", target);
        if (!payload) return;
        if (Item && typeof clipboard.write === "function" && typeof clipboard.read === "function") {
          // Native paste events may expose HTML while Async Clipboard exposes the custom type.
          const html = markGridNativeClipboard(parent.ownerDocument, payload);
          await clipboard.write([new Item({
            "text/plain": new Blob([payload.text], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
            ...(Item.supports?.(webQuireClipboard) && { [webQuireClipboard]: new Blob([payload.data], { type: quireClipboard }) })
          })]);
        } else {
          if (action === "cut") throw new Error("请在网格内使用原生剪切快捷键。");
          await clipboard.writeText(payload.text);
        }
        transfer.cancel();
        if (action === "cut" && canWrite(revision) && filter === rows(range.sheetId)) transfer.begin(range, payload.data, revision);
        return;
      }
      let text = "", data = "";
      if (Item && clipboard.read) {
        const items = await clipboard.read();
        const item = items.find(entry => entry.types.includes("text/plain") || entry.types.includes(webQuireClipboard));
        if (!item) throw new Error("剪贴板没有可粘贴的单元格。");
        if (item.types.includes("text/plain")) text = await (await item.getType("text/plain")).text();
        if (item.types.includes(webQuireClipboard)) {
          const payload = await item.getType(webQuireClipboard);
          if (payload.size > gridClipboardLimit) throw new Error("剪贴板内容超过单次粘贴范围。");
          data = await payload.text();
        } else data = await readGridNativeClipboardItem(parent.ownerDocument, item, text);
      } else text = await clipboard.readText();
      if (canWrite(revision) && filter === rows(range.sheetId)) await write(action, range, data, text, revision);
      else if (workbook.isOpen() && workbook.isEditable()) throw new Error("读取剪贴板期间工作簿或筛选视图已更新，请重新选择目标后粘贴。");
    } catch (error) { onError(error); }
  }

  parent.addEventListener("copy", copy, true);
  parent.addEventListener("cut", copy, true);
  parent.addEventListener("paste", paste, true);
  return {
    execute,
    cancelCut: transfer.cancel,
    /** Releases browser clipboard events owned by this projection. */
    dispose(): void {
      transfer.cancel();
      parent.removeEventListener("copy", copy, true);
      parent.removeEventListener("cut", copy, true);
      parent.removeEventListener("paste", paste, true);
    }
  };
}
