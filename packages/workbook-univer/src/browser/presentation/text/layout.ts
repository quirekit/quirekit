import { BooleanNumber, DEFAULT_STYLES, DocumentDataModel, HorizontalAlign, VerticalAlign, WrapStrategy,
  type ICellDataForSheetInterceptor, type IStyleData, type LocaleService, type Nullable, type Worksheet } from "@univerjs/core";
import { DEFAULT_PADDING_DATA, DocumentSkeleton, getDocsSkeletonPageSize, getShrinkToFitScale,
  scaleDocumentDataForShrinkToFit, SheetCellDocumentViewModel } from "@univerjs/preset-sheets-core";
import { distributesWorkbookLines, workbookVerticalLineSpacing, type WorkbookCellAppearance } from "@quirekit/workbook";
import { fromGridTextStyle, toGridText } from "./cell";

/** @param worksheet - Native owner of the formatted cell. @param cell - Value and rich text from display interceptors.
 * @param style - Effective native style. @param width - Width of this cell or text span in unscaled pixels.
 * @param locale - Grid renderer locale. @param lineGap - Native line advance correction.
 * @returns A dedicated paint skeleton with its horizontal insets. */
export function layoutGridCellText(worksheet: Worksheet, cell: ICellDataForSheetInterceptor, style: Nullable<IStyleData>,
  width: number, locale: LocaleService, lineGap: number) {
  const padding = style?.pd ?? DEFAULT_PADDING_DATA;
  const left = (padding.l ?? 2) + (cell.fontRenderExtension?.leftOffset ?? 0);
  const right = (padding.r ?? 2) + (cell.fontRenderExtension?.rightOffset ?? 0);
  // The native scalar document contains one paragraph. Explicit line breaks need the same paragraph records as rich cell input.
  const source = !cell.p && typeof cell.v === "string" && /[\r\n]/u.test(cell.v)
    ? { ...cell, p: toGridText({ kind: "value", value: cell.v.replace(/\r\n/gu, "\n") }, fromGridTextStyle(style ?? DEFAULT_STYLES)) } : cell;
  const text = worksheet.getCellDocumentModel(source, { ...style, pd: { ...padding, l: left, r: right } }, { isDeepClone: true });
  if (!text?.documentModel) return;
  const { documentModel, wrapStrategy, horizontalAlign } = text;
  const fullWidth = wrapStrategy === WrapStrategy.WRAP || horizontalAlign === HorizontalAlign.JUSTIFIED || horizontalAlign === HorizontalAlign.DISTRIBUTED;
  if (fullWidth) documentModel.updateDocumentDataPageSize(width);

  /** @param model - Transient, caller-owned display text. @returns Native line metrics and formatted glyphs. */
  function measure(model: DocumentDataModel): DocumentSkeleton {
    const layout = DocumentSkeleton.create(new SheetCellDocumentViewModel(model), locale, { lineGap });
    layout.calculate();
    return layout;
  }
  const layout = measure(documentModel);
  if (fullWidth) return { layout, left, right };

  const naturalWidth = getDocsSkeletonPageSize(layout)?.width ?? 0;
  const fontSize = style?.fs ?? DEFAULT_STYLES.fs;
  const multipleLines = (documentModel.getBody()?.paragraphs?.length ?? 0) > 1;
  const fit = style?.stf === BooleanNumber.TRUE ? getShrinkToFitScale(naturalWidth, width - left - right, fontSize) : 1;
  const fitted = fit < 1 ? new DocumentDataModel(scaleDocumentDataForShrinkToFit(documentModel.getSnapshot(), fit, fontSize)) : documentModel;
  // Explicit lines without wrapping share the natural width of the complete text block.
  if (multipleLines) fitted.updateDocumentDataPageSize(naturalWidth * fit + left + right);
  return { layout: multipleLines || fitted !== documentModel ? measure(fitted) : layout, left, right };
}

/** @param layout - Isolated, unrotated cell layout owned by its painter. @param height - Complete cell height.
 * @param vertical - Canonical workbook alignment. */
export function positionGridVerticalLines(layout: DocumentSkeleton, height: number, vertical: WorkbookCellAppearance["vertical"]): void {
  if (!distributesWorkbookLines(vertical)) return;
  const pages = layout.getSkeletonData()?.pages;
  const page = pages?.[0], section = page?.sections[0], column = section?.columns[0];
  if (pages?.length !== 1 || !page || page.sections.length !== 1 || !section || section.columns.length !== 1 || !column) return;
  const { lines } = column;
  const { before, between } = workbookVerticalLineSpacing(vertical, lines.length, height - page.marginTop - page.marginBottom - page.height);
  // Position the isolated line boxes using native glyph advances. The grid's geometry and editing skeleton are untouched.
  page.renderConfig = { ...page.renderConfig, verticalAlign: VerticalAlign.TOP };
  for (const [index, line] of lines.entries()) line.top += before + index * between;
}
