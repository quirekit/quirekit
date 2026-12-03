import type { Univer } from "@univerjs/core";
import { HeaderResizeRenderController, IEditorBridgeService, IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { WorkbookCommandCall, WorkbookDimensionAxis, WorkbookRange } from "@quirekit/workbook";
import type { UniverGridWorkbook, WorkbookGridOptions } from "../../types";
import { bindGridHeadingGestures } from "./gesture";
import { measureGridDimensions } from "./measure";
import { gridFitPositions, gridHeadingRange } from "./targets";
import { gridDimensionPixels, workbookSizeFromGrid } from "./units";

/** @param univer - Mounted renderer. @param grid - Active native worksheet projection.
 * @param options - Canonical edit authority. @param digitWidth - Normal font's measured digit width.
 * @param ready - Whether headings can own input.
 * @returns Heading input, explicit measurement, and lifecycle controls. */
export function bindGridDimensions(univer: Univer, grid: UniverGridWorkbook, options: WorkbookGridOptions,
  digitWidth: number, ready: () => boolean) {
  const { parent, workbook, onEdit, onError } = options;
  const injector = univer.__getInjector();
  const cellEditor = injector.get(IEditorBridgeService);
  let measurement = 0;

  /** @returns Whether the headings may start or finish a write. */
  function editable(): boolean { return ready() && workbook.isEditable() && !cellEditor.isVisible().visible; }

  /** @param axis - Heading to measure. @param ranges - Captured selection on the active sheet.
   * @param sheetId - Owner of the selection. @param revision - Required workbook revision. */
  async function fit(axis: WorkbookDimensionAxis, ranges: readonly WorkbookRange[], sheetId: string, revision: number): Promise<void> {
    const request = ++measurement;
    /** @returns Whether this request still owns the active renderer and revision. */
    function current(): boolean {
      return editable() && request === measurement && workbook.revision === revision && grid.getActiveSheet().getSheetId() === sheetId;
    }
    if (!current()) return;
    try {
      const sheet = grid.getActiveSheet();
      const skeleton = sheet.getSkeleton();
      const browser = parent.ownerDocument.defaultView;
      if (!skeleton || !browser) return;
      // Measure one revision, then publish numeric sizes together under the same authority as manual dimensions.
      const sizes = await measureGridDimensions(skeleton, axis, gridFitPositions(axis, ranges), browser, current);
      if (!sizes || !current()) return;
      const commands: WorkbookCommandCall[] = [];
      for (const [index, pixels] of sizes) {
        const size = workbookSizeFromGrid(axis, pixels, digitWidth);
        const previous = axis === "row" ? sheet.getRowHeight(index) : sheet.getColumnWidth(index);
        if (gridDimensionPixels(axis, size, digitWidth) === previous) continue;
        commands.push({ name: "setWorksheetDimension", target: gridHeadingRange(sheetId, axis, index), params: { axis, size } });
      }
      if (commands.length) onEdit(commands, revision);
    } catch (error) { if (current()) onError(error); }
  }

  const release = bindGridHeadingGestures(univer, grid, options, digitWidth, editable, fit);
  return {
    /** Yields heading resize interaction to the adapter, which uses the visible header pane. */
    bindPermission(): void {
      const controller = injector.get(IRenderManagerService).getRenderUnitById(grid.getId())?.with(HeaderResizeRenderController);
      if (!controller) return;
      const { interceptor } = controller;
      controller.disposeWithMe(interceptor.intercept(interceptor.getInterceptPoints().HEADER_RESIZE_PERMISSION_CHECK, {
        priority: 100,
        handler: () => false
      }));
    },
    /** @param axis - Heading to auto-size. @param target - Menu selection.
     * @param revision - Workbook revision when the menu opened. @returns Completion of the fit request. */
    fit(axis: WorkbookDimensionAxis, target: WorkbookRange, revision: number): Promise<void> {
      return fit(axis, [target], target.sheetId, revision);
    },
    /** Releases gesture listeners and invalidates any pending measurement. */
    dispose(): void { measurement++; release(); }
  };
}
