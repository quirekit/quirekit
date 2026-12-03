import { CellValueType, type ICellCustomRender, type ICellRenderContext, type Univer } from "@univerjs/core";
import { INTERCEPTOR_POINT, SheetInterceptorService } from "@univerjs/sheets";
import { CURSOR_TYPE, IEditorBridgeService, IRenderManagerService } from "@univerjs/preset-sheets-core";
import { workbookRangeSize, workbookTransactionCellLimit, type indexWorkbookCheckboxes, type WorkbookRange } from "@quirekit/workbook";
import { projectGridSelection, sourceGridCell } from "../../row-view/coordinates";
import { readGridSelection } from "../../selection";
import type { UniverGridWorkbook, WorkbookGridOptions } from "../../types";
import { checkboxBounds, paintGridCheckbox, readGridCheckboxAppearance } from "./paint";

/** @param univer - Mounted canvas services. @param grid - Active projection.
 * @param areas - Per-sheet index of published checkbox areas. @param options - Workbench and edit authority.
 * @param ready - Whether normal worksheet interaction is active. @returns Cleanup for the projection-local widgets. */
export function installGridCheckboxControls(univer: Univer, grid: UniverGridWorkbook, areas: ReadonlyMap<string, ReturnType<typeof indexWorkbookCheckboxes>>,
  options: WorkbookGridOptions, ready: () => boolean): () => void {
  const injector = univer.__getInjector();
  const editor = injector.get(IEditorBridgeService);
  const renders = injector.get(IRenderManagerService);
  const { parent, workbook } = options;
  const workbookId = grid.getId();
  const appearance = readGridCheckboxAppearance(parent);
  /** @returns The standard checkbox width plus space on each side for column autofit. */
  const preferCheckboxWidth = () => appearance.size + 6;

  /** @returns Whether the editor accepts another workbook input. */
  function writable(): boolean { return ready() && workbook.isEditable() && !editor.isVisible().visible && !options.cellSelectionTool?.isActive(); }

  /** @param target - A range of visible or selected checkboxes at the current revision. */
  function toggle(target: WorkbookRange): void {
    if (!writable() || grid.getActiveSheet().getSheetId() !== target.sheetId) return;
    options.onEdit([{ name: "toggleCellCheckboxes", target, params: { includeBlank: false } }], workbook.revision);
  }

  /** @param checked - Displayed control state. @param literal - Whether click may toggle the authored value.
   * @returns A shared renderer and hit tester for cells in this state. */
  function widget(checked: boolean, literal: boolean): ICellCustomRender {
    return {
      drawWith(ctx, info) { paintGridCheckbox(ctx, info, checked, appearance); },
      ...(literal && {
        isHit(position: { x: number; y: number }, info: ICellRenderContext) {
          if (!writable()) return false;
          const bounds = checkboxBounds(info, appearance.size);
          return Boolean(bounds && position.x >= bounds.x && position.y >= bounds.y
            && position.x <= bounds.x + bounds.size && position.y <= bounds.y + bounds.size);
        },
        onPointerDown({ subUnitId, row, col }: ICellRenderContext, event: MouseEvent) {
          if (event.button !== 0 || event.ctrlKey) return;
          const cell = sourceGridCell(options, { sheetId: subUnitId, row, column: col });
          toggle({ sheetId: cell.sheetId, startRow: cell.row, endRow: cell.row, startColumn: cell.column, endColumn: cell.column });
        },
        onPointerEnter({ unitId }: ICellRenderContext) { renders.getRenderUnitById(unitId)?.scene.setCursor(CURSOR_TYPE.POINTER); },
        onPointerLeave({ unitId }: ICellRenderContext) { renders.getRenderUnitById(unitId)?.scene.resetCursor(); }
      })
    };
  }

  const editableWidgets = [widget(false, true), widget(true, true)];
  const calculatedWidgets = [widget(false, false), widget(true, false)];
  const service = injector.get(SheetInterceptorService);
  const interceptor = service.intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    priority: 8,
    handler(value, { unitId, subUnitId, row, col, rawData, worksheet }, next) {
      const result = next(value);
      const scan = unitId === workbookId && areas.get(subUnitId);
      // An untouched cell in a checkbox column stays blank and receives its picker only when it is active.
      if (!scan || rawData?.t !== CellValueType.BOOLEAN || rawData.v == null) return result;
      const cell = { sheetId: subUnitId, startRow: row, endRow: row, startColumn: col, endColumn: col };
      if (!scan(cell, () => true) || worksheet.getMergedCell(row, col)) return result;
      const checked = rawData?.v === true || rawData?.v === 1 || rawData?.v === "1";
      const renderer = (rawData?.f ? calculatedWidgets : editableWidgets)[checked ? 1 : 0]!;
      return { ...result, coverable: false, fontRenderExtension: { ...result?.fontRenderExtension, isSkip: true },
        interceptorAutoWidth: preferCheckboxWidth, customRender: [...result?.customRender ?? [], renderer] };
    }
  });

  /** @param event - Grid keyboard input outside an editing buffer. */
  function keyboard(event: KeyboardEvent): void {
    if (event.key !== " " || event.isComposing || event.repeat || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || !writable()) return;
    const sheet = grid.getActiveSheet();
    const native = readGridSelection(sheet);
    const { range, cell, ranges } = projectGridSelection(options.filterView, native, "source");
    const size = workbookRangeSize(range);
    if (ranges || size > workbookTransactionCellLimit || !areas.get(range.sheetId)?.(range, () => true)) return;
    const merge = sheet.getSheet().getMergedCell(native.cell.row, native.cell.column);
    if (merge && range.startRow >= merge.startRow && range.endRow <= merge.endRow
      && range.startColumn >= merge.startColumn && range.endColumn <= merge.endColumn) return;
    if (size === 1) {
      const { input } = workbook.readCell(cell);
      if (input?.kind !== "value" || typeof input.value !== "boolean") return;
    }
    event.preventDefault();
    event.stopPropagation();
    toggle(range);
  }

  parent.addEventListener("keydown", keyboard, true);
  return () => { parent.removeEventListener("keydown", keyboard, true); interceptor.dispose(); };
}
