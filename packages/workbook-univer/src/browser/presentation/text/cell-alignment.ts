import { BooleanNumber, HorizontalAlign, LocaleService, WrapStrategy, type ICellCustomRender, type ICellRenderContext, type IDisposable, type Univer } from "@univerjs/core";
import { Documents, getDocsSkeletonPageSize, type SpreadsheetSkeleton, type UniverRenderingContext } from "@univerjs/preset-sheets-core";
import { INTERCEPTOR_POINT, type SheetInterceptorService } from "@univerjs/sheets";
import { distributesWorkbookLines, workbookFillCopies, type WorkbookCellAppearance, type WorkbookCellFormat,
  type WorkbookRevisionEvent, type WorkbookWorksheetPresentation } from "@quirekit/workbook";
import type { WorkbookGridOptions } from "../../types";
import { layoutGridCellText, positionGridVerticalLines } from "./layout";

/** @param appearance - One authored or inherited style.
 * @returns Whether a cell with this style requires paint beyond the native alignment modes. */
function hasCustomCellAlignment(appearance: Pick<WorkbookCellFormat, "horizontal" | "vertical"> | null | undefined): boolean {
  return appearance?.horizontal === "fill" || distributesWorkbookLines(appearance?.vertical);
}

/** @param documents - Native writer reused by this worksheet view. @param locale - Renderer locale.
 * @param fill - Repeats the block horizontally. @param vertical - Optional mode for spacing the line boxes.
 * @returns Cell-local painter for the alignment combination. */
function createCellAlignmentRenderer(documents: Documents, locale: LocaleService, fill: boolean,
  vertical?: WorkbookCellAppearance["vertical"]): ICellCustomRender {
  return {
    /** @param ctx - Canvas in the native viewport's worksheet coordinate space.
     * @param info - Final display value, style and cell rectangle. @param skeleton - Active sheet text metrics. */
    drawWith(ctx: UniverRenderingContext, { data, primaryWithCoord, style, worksheet }: ICellRenderContext, skeleton: SpreadsheetSkeleton) {
      if (!data) return;
      const { startX, endX, startY, endY } = primaryWithCoord.isMergedMainCell ? primaryWithCoord.mergeInfo : primaryWithCoord;
      const width = endX - startX, height = endY - startY;
      if (width <= 0 || height <= 0) return;
      const effectiveStyle = fill ? { ...style, ht: HorizontalAlign.LEFT, tb: WrapStrategy.CLIP, stf: BooleanNumber.FALSE } : style;
      const text = layoutGridCellText(worksheet, data, effectiveStyle, width, locale, skeleton.textLineGap);
      if (!text) return;
      const { left, right, layout } = text;
      const advance = fill ? getDocsSkeletonPageSize(layout)?.width ?? 0 : 0;
      const copies = fill ? workbookFillCopies(width - left - right, advance) : 1;
      positionGridVerticalLines(layout, height, vertical);
      documents.resize(width, height).changeSkeleton(layout);
      ctx.save();
      try {
        ctx.beginPath();
        ctx.rect(startX, startY, width, height);
        ctx.clip();
        ctx.translate(startX, startY);
        for (let copy = 0; copy < copies; copy++) {
          documents.render(ctx);
          ctx.translate(advance, 0);
        }
      } finally { ctx.restore(); }
    }
  };
}

/** @param univer - Current native grid. @param unitId - Workbook owning the paint.
 * @param service - Worksheet cell display port. @param options - Canonical workbook and retained file styles.
 * @param sheets - Initial sparse formats. @returns Observer for committed alignment changes. */
export function bindGridCellAlignment(univer: Univer, unitId: string, service: SheetInterceptorService,
  { workbook, appearance, filterView }: WorkbookGridOptions, sheets: readonly WorkbookWorksheetPresentation[]) {
  const retained = hasCustomCellAlignment(appearance?.normal) || appearance?.styles.some(hasCustomCellAlignment);
  const styled = new Set(sheets.filter(sheet => sheet.formats?.some(({ format }) => hasCustomCellAlignment(format))).map(sheet => sheet.id));
  let installed: IDisposable | undefined;
  /** Installs display-only painting when an imported or authored format needs it. */
  function install(): void {
    if (installed || !retained && !styled.size) return;
    const documents = new Documents("quirekit-aligned-cell-text");
    const locale = univer.__getInjector().get(LocaleService);
    const fillRenderer = createCellAlignmentRenderer(documents, locale, true);
    const justify = [createCellAlignmentRenderer(documents, locale, false, "justify"), createCellAlignmentRenderer(documents, locale, true, "justify")] as const;
    const distributed = [createCellAlignmentRenderer(documents, locale, false, "distributed"), createCellAlignmentRenderer(documents, locale, true, "distributed")] as const;
    const intercept = service.intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
      displayOnly: true, priority: 11,
      handler(cell, { unitId: owner, subUnitId: sheetId, row, col: column, worksheet }, next) {
        const display = next(cell);
        if (owner !== unitId || !display || display.v == null && !display.p || display.fontRenderExtension?.isSkip
          || display.customRender?.length || !retained && !styled.has(sheetId) || !workbook.isOpen()) return display;
        const address = { sheetId, row, column };
        const { horizontal, vertical } = workbook.readFormat(address);
        const fill = horizontal === "fill";
        const spread = vertical === "justify" ? justify : vertical === "distributed" ? distributed : undefined;
        const renderer = spread ? spread[fill ? 1 : 0] : fill ? fillRenderer : undefined;
        if (!renderer) return display;
        if (horizontal === "centerContinuous") {
          // The contiguous-span painter owns ordinary cells. This painter still positions text in physical merges.
          const displayRow = filterView?.rowProjection?.(sheetId)?.display(address).row ?? row;
          const merge = worksheet.getCellInfoInMergeData(displayRow, column);
          if (!merge.isMerged && !merge.isMergedMainCell) return display;
        }
        return { ...display, coverable: false, customRender: [renderer], fontRenderExtension: { ...display.fontRenderExtension, isSkip: true } };
      }
    });
    installed = { dispose() { intercept.dispose(); documents.dispose(); } };
  }
  install();
  univer.onDispose(() => installed?.dispose());
  /** @param event - Published revision before native cells are replayed. */
  return (event: WorkbookRevisionEvent): void => {
    if (retained) return;
    for (const { address, format } of event.changes) if (hasCustomCellAlignment(format?.after)) styled.add(address.sheetId);
    install();
  };
}
