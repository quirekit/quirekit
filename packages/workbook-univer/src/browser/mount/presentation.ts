import { IEditorBridgeService } from "@univerjs/preset-sheets-core";
import { SheetInterceptorService } from "@univerjs/sheets";
import { bindUniverFilters } from "../../visibility";
import { disableFreezeHandles } from "../preset";
import { bindGridCellDecorations } from "../presentation/cell-decorations";
import { bindGridCheckboxes } from "../presentation/checkbox/bind";
import { bindGridColorScales } from "../presentation/color-scales";
import { bindGridCommentMarkers } from "../presentation/comment-markers";
import { bindGridConditionalBars } from "../presentation/conditional-bars/bind";
import { bindGridConditionalIcons } from "../presentation/conditional-icons/bind";
import { bindGridAutoRowHeights } from "../presentation/dimensions/auto-height";
import { bindGridDimensions } from "../presentation/dimensions/bind";
import { createGridResizeReplay } from "../presentation/dimensions/replay";
import { bindGridOutline } from "../presentation/outline/bind";
import { bindGridPivotLabelPadding } from "../presentation/pivot/labels";
import { refreshGridCellAppearance } from "../presentation/refresh";
import { createGridRevisionReplay } from "../presentation/revision";
import { bindGridSourceTables } from "../presentation/source-tables";
import { bindGridCenterAcross } from "../presentation/text/center-across";
import { bindGridCellAlignment } from "../presentation/text/cell-alignment";
import { mountGridTextPresentation } from "../presentation/text/mount";
import { GridSheetInterceptorService } from "../presentation/view/row-interceptors";
import { mountGridWorksheetBackground } from "../presentation/view/background";
import { bindGridCellAnchor } from "../presentation/viewport/active-cell";
import { bindGridRangeProjection } from "../presentation/viewport/ranges";
import { createGridProjection } from "../projection";
import type { GridMountContext } from "./types";

/** @param context - One native mount. @returns Live painting, geometry and decoration services for that mount. */
export function bindGridMountPresentation(context: GridMountContext) {
  const { univer, univerAPI, options, surface, state, replay } = context;
  const { workbook: session } = options;
  // Creating the first workbook starts the Sheets plugins and registers their services.
  const { workbook, apply, sheets, digitWidth, indentUnit, baseSizes, imageInputs } = createGridProjection(options, univerAPI,
    sheetIds => refreshGridCellAppearance(univer, workbook, sheetIds));
  const injector = univer.__getInjector();
  const sheetInterceptor = injector.get(SheetInterceptorService);
  if (sheetInterceptor instanceof GridSheetInterceptorService) sheetInterceptor.bindRowProjection(options.filterView?.rowProjection);
  const editorBridge = injector.get(IEditorBridgeService);
  /** @returns Whether the mounted input proxy is currently editing a cell. */
  const isTextEditing = () => editorBridge.isVisible().visible;
  const decorations = bindGridCellDecorations(univer, workbook, sheets, session);
  const tableStyles = bindGridSourceTables(injector, options, indentUnit);
  const pivotLabels = bindGridPivotLabelPadding(injector, options);
  mountGridTextPresentation(univer, univerAPI, workbook.getId(), sheetInterceptor);
  const centerAcross = bindGridCenterAcross(univer, univerAPI, workbook.getId(), sheetInterceptor, options, sheets);
  const cellAlignment = bindGridCellAlignment(univer, workbook.getId(), sheetInterceptor, options, sheets);
  mountGridWorksheetBackground(univer, univerAPI, workbook.getId(), session);
  /** @param sheetId - Current sheet. @returns Effective row mask in the mounted viewport. */
  const filteredRows = (sheetId: string) => options.filterView?.rows(sheetId) ?? session.filteredRows(sheetId);
  const filters = bindUniverFilters(sheets, ({ id }) => filteredRows(id), sheetInterceptor, workbook.getId());
  const resize = createGridResizeReplay(univerAPI, workbook, baseSizes, digitWidth);
  const replayRevision = createGridRevisionReplay(injector, univerAPI, workbook, sheets, apply, resize, options.appearance, session.conditionalPreviewMatches);
  const conditionalBars = bindGridConditionalBars(univer, univerAPI, workbook, sheets, session, options.appearance, options.filterView);
  const conditionalIcons = bindGridConditionalIcons(univer, univerAPI, workbook.getId(), sheets, session, options.appearance, options.filterView);
  const colorScales = bindGridColorScales(univer, workbook.getId(), sheets, session, options.appearance);
  disableFreezeHandles(univer);
  const anchor = bindGridCellAnchor(context, workbook, () => state.ready && !state.destroyed && !state.replaying && !state.drawings?.selected);
  const overlays = bindGridRangeProjection(univer, univerAPI, workbook, options, () => state.ready && !state.destroyed, () => !state.drawings?.selected);
  const outline = bindGridOutline(univer, univerAPI, workbook, options, surface, () => state.ready && !state.destroyed);
  const dimensions = bindGridDimensions(univer, workbook, options, digitWidth, () => state.ready && !state.destroyed && !state.drawings?.selected);
  const autoRows = bindGridAutoRowHeights(univerAPI, workbook, options, () => state.ready && !state.destroyed, replay);
  const checkboxes = bindGridCheckboxes(univer, workbook, sheets, options, () => state.ready && !state.destroyed && !state.replaying && !state.drawings?.selected);
  const comments = bindGridCommentMarkers(univer, workbook, session);

  return { workbook, imageInputs, isTextEditing, decorations, tableStyles, pivotLabels, filters, filteredRows, replayRevision,
    conditionalBars, conditionalIcons, colorScales, centerAcross, cellAlignment, anchor, overlays, outline, dimensions, autoRows, checkboxes, comments };
}
