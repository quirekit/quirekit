import { HorizontalAlign, LifecycleService, LifecycleStages,
  LocaleService, type IDisposable, type IRange, type IScale, type Nullable, type ICellDataForSheetInterceptor, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { Documents, SheetExtension, type IDrawInfo, type SpreadsheetSkeleton, type UniverRenderingContext } from "@univerjs/preset-sheets-core";
import { INTERCEPTOR_POINT, type SheetInterceptorService } from "@univerjs/sheets";
import { workbookCenterAcrossSpans, type WorkbookCenteredTextRole, type WorkbookRevisionEvent, type WorkbookWorksheetPresentation } from "@quirekit/workbook";
import { filter, take } from "rxjs";
import type { WorkbookGridOptions } from "../../types";
import { layoutGridCellText, positionGridVerticalLines } from "./layout";

/** @param cell - Cell projection with authored and calculated data. @returns Whether it blocks another value's text span. */
function occupied(cell: Nullable<ICellDataForSheetInterceptor>): boolean {
  return cell != null && (cell.v != null || cell.p != null || cell.f != null || Boolean(cell.isInArrayFormulaRange)
    || Boolean(cell.customRender?.length) || Boolean(cell.linkUrl));
}

/** Draws only the text for center-across cells, using the pane's existing worksheet transform and clip. */
class GridCenterAcross extends SheetExtension {
  override uKey = "quirekit-center-across";
  override Z_INDEX = 55;
  private readonly documents = new Documents("quirekit-centered-cell-text");

  /** @param options - Workbook and optional row projection. @param enabled - Whether this sheet uses the alignment.
   * @param owned - Render flags created by the matching native text interceptor. @param locale - Native text layout locale. */
  constructor(private readonly options: WorkbookGridOptions, private readonly enabled: (sheetId: string) => boolean,
    private readonly owned: WeakSet<object>, private readonly locale: LocaleService) { super(); }

  /** @param ctx - Pane context in worksheet coordinates. @param _scale - Native scale already applied.
   * @param skeleton - Published geometry. @param _diff - Native damage areas. @param info - Viewport-visible window. */
  override draw(ctx: UniverRenderingContext, _scale: IScale, skeleton: SpreadsheetSkeleton, _diff?: IRange[], info?: IDrawInfo): void {
    const { worksheet, rowColumnSegment } = skeleton;
    const sheetId = worksheet.getSheetId();
    if (!this.enabled(sheetId)) return;
    const projection = this.options.filterView?.rowProjection?.(sheetId);
    const last = worksheet.getColumnCount() - 1;
    const painted = new Set<string>();
    for (const window of info?.viewRanges.length ? info.viewRanges : [rowColumnSegment]) {
      const first = Math.max(0, window.startColumn), end = Math.min(last, window.endColumn);
      if (first > end) continue;
      const lastRow = Math.min(window.endRow, worksheet.getRowCount() - 1);
      for (let row = Math.max(0, window.startRow); row <= lastRow; row++) {
        if (!worksheet.getRowVisible(row)) continue;
        const sourceRow = projection?.source({ sheetId, row, column: 0 }).row ?? row;
        const anchors = new Map<number, ICellDataForSheetInterceptor>();
        /** @param column - Physical column. @returns Its role in a centered text span. */
        const role = (column: number): WorkbookCenteredTextRole => {
          if (this.options.workbook.readFormat({ sheetId, row: sourceRow, column }).horizontal !== "centerContinuous") return "stop";
          const merge = worksheet.getCellInfoInMergeData(row, column);
          if (merge.isMerged || merge.isMergedMainCell) return "stop";
          const cell = worksheet.getCell(row, column);
          if (cell?.fontRenderExtension && this.owned.has(cell.fontRenderExtension)) {
            anchors.set(column, cell);
            return "anchor";
          }
          return occupied(cell) ? "stop" : "blank";
        };
        for (const span of workbookCenterAcrossSpans(0, last, first, end, role)) {
          const { startColumn, endColumn } = span;
          const key = row + ":" + startColumn;
          if (painted.has(key) || !worksheet.getColVisible(startColumn)) continue;
          painted.add(key);
          const cell = anchors.get(startColumn)!;
          const start = skeleton.getNoMergeCellWithCoordByIndex(row, startColumn, false);
          const right = skeleton.getNoMergeCellWithCoordByIndex(row, endColumn, false).endX;
          const width = right - start.startX, height = start.endY - start.startY;
          if (width <= 0 || height <= 0) continue;
          const style = worksheet.getComposedCellStyleByCellData(sourceRow, startColumn, cell);
          const text = layoutGridCellText(worksheet, cell, { ...style, ht: HorizontalAlign.CENTER }, width, this.locale, skeleton.textLineGap);
          if (!text) continue;
          const { layout } = text;
          positionGridVerticalLines(layout, height, this.options.workbook.readFormat({ sheetId, row: sourceRow, column: startColumn }).vertical);
          ctx.save();
          try {
            ctx.beginPath();
            ctx.rect(start.startX, start.startY, width, height);
            ctx.clip();
            ctx.translate(start.startX, start.startY);
            this.documents.resize(width, height).changeSkeleton(layout).render(ctx);
          } finally { ctx.restore(); }
        }
      }
    }
  }

  /** Releases the native text renderer with its mounted sheet. */
  override dispose(): void {
    this.documents.dispose();
    super.dispose();
  }
}

/** @param univer - Mounted grid instance. @param api - Native sheet registration.
 * @param unitId - Workbook ID. @param service - Display-only cell interceptor port.
 * @param options - Canonical workbook and current local view. @param sheets - Initial sparse formats.
 * @returns Observer for committed alignment changes, called before the projection updates. */
export function bindGridCenterAcross(univer: Univer, api: FUniver, unitId: string, service: SheetInterceptorService,
  options: WorkbookGridOptions, sheets: readonly WorkbookWorksheetPresentation[]) {
  const { workbook, appearance } = options;
  const retained = appearance?.normal?.horizontal === "centerContinuous"
    || appearance?.styles.some(style => style.horizontal === "centerContinuous");
  const styled = new Set(sheets.filter(sheet =>
    sheet.formats?.some(entry => entry.format.horizontal === "centerContinuous")).map(sheet => sheet.id));
  /** @param sheetId - Projected sheet. @returns Whether its paint needs to check span formats. */
  const enabled = (sheetId: string) => Boolean(retained || styled.has(sheetId)) && workbook.isOpen();
  const injector = univer.__getInjector();
  let ready = false;
  let installed: IDisposable | undefined;
  /** Installs the paint extension and its matching text diversion only once a sheet needs them. */
  function install(): void {
    if (!ready || installed || !retained && !styled.size) return;
    const owned = new WeakSet<object>();
    const layer = new GridCenterAcross(options, enabled, owned, injector.get(LocaleService));
    const registration = api.registerSheetMainExtension(unitId, layer);
    const intercept = service.intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
      // Read the finished display value after native formatting and cell controls have resolved.
      displayOnly: true, priority: 11,
      handler(cell, { unitId: id, subUnitId, row, col, worksheet }, next) {
        const display = next(cell);
        if (id !== unitId || !enabled(subUnitId) || !display || display.v == null && !display.p
          || display.fontRenderExtension?.isSkip || display.customRender?.length) return display;
        const address = { sheetId: subUnitId, row, column: col };
        if (workbook.readFormat(address).horizontal !== "centerContinuous") return display;
        const displayRow = options.filterView?.rowProjection?.(subUnitId)?.display(address).row ?? row;
        const merge = worksheet.getCellInfoInMergeData(displayRow, col);
        if (merge.isMerged || merge.isMergedMainCell) return display;
        const fontRenderExtension = { ...display.fontRenderExtension, isSkip: true };
        owned.add(fontRenderExtension);
        return { ...display, fontRenderExtension, coverable: false };
      }
    });
    installed = { dispose() { intercept.dispose(); registration.dispose(); layer.dispose(); } };
    layer.parent?.makeDirty(true);
  }
  const lifecycle = injector.get(LifecycleService);
  const subscription = lifecycle.lifecycle$.pipe(filter(stage => stage >= LifecycleStages.Rendered), take(1)).subscribe(() => {
    ready = true;
    install();
  });
  univer.onDispose(() => { subscription.unsubscribe(); installed?.dispose(); });
  /** @param event - Published worksheet revision. */
  return (event: WorkbookRevisionEvent): void => {
    for (const { address, format } of event.changes) if (format?.after?.horizontal === "centerContinuous") styled.add(address.sheetId);
    install();
  };
}
