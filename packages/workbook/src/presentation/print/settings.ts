import { WorkbookError } from "../../model/error";
import { formatWorkbookColumn, parseWorkbookColumn, parseWorkbookRange, validateWorkbookRange, workbookColumns, workbookRows } from "../../model/range";
import { mapWorkbookAxisPosition, mapWorkbookAxisSpan, mapWorkbookRange, workbookAxisLength } from "../../structure/map";
import type { WorkbookAxisSpan, WorkbookAxisSplice } from "../../structure/types";
import { copyWorkbookPrintBreaks, sameWorkbookPrintBreaks } from "./breaks";
import { copyWorkbookPrintPageText, defaultWorkbookPrintTextMargin, maximumWorkbookFirstPageNumber, sameWorkbookPrintPageText } from "./page-text";
import type { WorkbookPrintArea, WorkbookPrintPaper, WorkbookPrintScaling, WorkbookWorksheetPrintLayout } from "./types";

/** Physical paper dimensions in inches, in portrait order. */
export const workbookPrintPaperSizes: Readonly<Record<WorkbookPrintPaper, readonly [number, number]>> = {
  a4: [210 / 25.4, 297 / 25.4], letter: [8.5, 11], a3: [297 / 25.4, 420 / 25.4],
  a5: [148 / 25.4, 210 / 25.4], legal: [8.5, 14], b5: [182 / 25.4, 257 / 25.4]
};
/** Maximum independent ranges encoded by one worksheet layout. */
export const maximumWorkbookPrintAreas = 32;
/** Initial choices for an authored worksheet layout. */
export const defaultWorkbookPrintLayout: WorkbookWorksheetPrintLayout = Object.freeze({
  areas: Object.freeze([]), paper: "a4", landscape: false,
  margins: Object.freeze({ left: 0.5, right: 0.5, top: 0.5, bottom: 0.5 }),
  scaling: Object.freeze({ kind: "percent", percent: 100 }), gridlines: false, pageOrder: "downThenOver"
});

/** @param left - Earlier layout. @param right - Later layout. @returns Whether pagination settings are unchanged. */
export function sameWorkbookPrintLayout(left?: WorkbookWorksheetPrintLayout, right?: WorkbookWorksheetPrintLayout): boolean {
  return left === right || Boolean(left && right
    && left.paper === right.paper && left.landscape === right.landscape && left.pageOrder === right.pageOrder
    && (left.horizontalCentered ?? false) === (right.horizontalCentered ?? false)
    && (left.verticalCentered ?? false) === (right.verticalCentered ?? false)
    && left.gridlines === right.gridlines && left.scaling.kind === right.scaling.kind
    && (left.scaling.kind === "fit" ? right.scaling.kind === "fit" && left.scaling.width === right.scaling.width
      && left.scaling.height === right.scaling.height : right.scaling.kind === "percent" && left.scaling.percent === right.scaling.percent)
    && left.margins.left === right.margins.left && left.margins.right === right.margins.right
    && left.margins.top === right.margins.top && left.margins.bottom === right.margins.bottom
    && (left.margins.header ?? defaultWorkbookPrintTextMargin) === (right.margins.header ?? defaultWorkbookPrintTextMargin)
    && (left.margins.footer ?? defaultWorkbookPrintTextMargin) === (right.margins.footer ?? defaultWorkbookPrintTextMargin)
    && left.firstPageNumber === right.firstPageNumber && sameWorkbookPrintPageText(left.pageText, right.pageText)
    && sameWorkbookPrintBreaks(left.rowBreaks, right.rowBreaks) && sameWorkbookPrintBreaks(left.columnBreaks, right.columnBreaks)
    && left.titleRows?.first === right.titleRows?.first && left.titleRows?.last === right.titleRows?.last
    && left.bottomTitleRows?.first === right.bottomTitleRows?.first && left.bottomTitleRows?.last === right.bottomTitleRows?.last
    && left.titleColumns?.first === right.titleColumns?.first && left.titleColumns?.last === right.titleColumns?.last
    && left.areas.length === right.areas.length && left.areas.every((area, i) => {
      const next = right.areas[i]!;
      return area.startRow === next.startRow && area.endRow === next.endRow && area.startColumn === next.startColumn && area.endColumn === next.endColumn;
    }));
}

/** @param span - Optional inclusive title interval. @param length - Grid axis length. @returns Detached title interval. */
function copyTitles(span: WorkbookAxisSpan | undefined, length: number): WorkbookAxisSpan | undefined {
  if (span === undefined) return;
  if (!span || !Number.isInteger(span.first) || !Number.isInteger(span.last) || span.first < 0 || span.first > span.last || span.last >= length) {
    throw new WorkbookError("invalid-input", "打印标题需要位于工作表内的连续行或列。");
  }
  return Object.freeze({ first: span.first, last: span.last });
}

/** @param scaling - Proposed print scale. @returns Detached scaling without inactive settings. */
function copyScaling(scaling: WorkbookPrintScaling): WorkbookPrintScaling {
  if (scaling?.kind === "percent" && Number.isInteger(scaling.percent) && scaling.percent >= 10 && scaling.percent <= 400) {
    return Object.freeze({ kind: "percent", percent: scaling.percent });
  }
  if (scaling?.kind === "fit" && (scaling.width || scaling.height)
    && [scaling.width, scaling.height].every(n => Number.isInteger(n) && n >= 0 && n <= 32767)) {
    return Object.freeze({ kind: "fit", width: scaling.width, height: scaling.height });
  }
  throw new WorkbookError("invalid-input", "请输入 10% 至 400% 的缩放比例，或至少指定一个适合页数。");
}

/** @param layout - Candidate print settings. @returns Valid and immutable settings. */
export function copyWorkbookPrintLayout(layout: WorkbookWorksheetPrintLayout): WorkbookWorksheetPrintLayout {
  const { areas, titleRows, bottomTitleRows, titleColumns, rowBreaks, columnBreaks, firstPageNumber, pageText, paper, landscape, margins,
    scaling, gridlines, pageOrder, horizontalCentered = false, verticalCentered = false } = layout;
  if (!Object.hasOwn(workbookPrintPaperSizes, paper) || typeof landscape !== "boolean" || typeof gridlines !== "boolean"
    || typeof horizontalCentered !== "boolean" || typeof verticalCentered !== "boolean"
    || (pageOrder !== "downThenOver" && pageOrder !== "overThenDown") || !Array.isArray(areas) || areas.length > maximumWorkbookPrintAreas) {
    throw new WorkbookError("invalid-input", "打印版式需要有效的纸张、方向、页序及至多 32 个区域。");
  }
  const [short, long] = workbookPrintPaperSizes[paper];
  if (!margins || ![margins.left, margins.right, margins.top, margins.bottom].every(n => Number.isFinite(n) && n >= 0)
    || margins.left + margins.right >= (landscape ? long : short) || margins.top + margins.bottom >= (landscape ? short : long)) {
    throw new WorkbookError("invalid-input", "页边距需在纸张内留下可打印区域。");
  }
  const { header = defaultWorkbookPrintTextMargin, footer = defaultWorkbookPrintTextMargin } = margins;
  if (![header, footer].every(n => Number.isFinite(n) && n >= 0 && n < (landscape ? short : long))) {
    throw new WorkbookError("invalid-input", "页眉和页脚边距必须位于纸张内。");
  }
  if (firstPageNumber !== undefined && (!Number.isInteger(firstPageNumber) || firstPageNumber < 1 || firstPageNumber > maximumWorkbookFirstPageNumber)) {
    throw new WorkbookError("invalid-input", "请输入有效的起始页码。");
  }
  const rowCuts = copyWorkbookPrintBreaks(rowBreaks, "row");
  const columnCuts = copyWorkbookPrintBreaks(columnBreaks, "column");
  const decorations = copyWorkbookPrintPageText(pageText);
  const rows = copyTitles(titleRows, workbookRows), columns = copyTitles(titleColumns, workbookColumns);
  const bottomRows = copyTitles(bottomTitleRows, workbookRows);
  return Object.freeze({
    areas: Object.freeze(areas.map(({ startRow, endRow, startColumn, endColumn }) => {
      const range = { startRow, endRow, startColumn, endColumn };
      validateWorkbookRange({ sheetId: "", ...range });
      return Object.freeze(range);
    })),
    ...(rows && { titleRows: rows }), ...(bottomRows && { bottomTitleRows: bottomRows }), ...(columns && { titleColumns: columns }), paper, landscape,
    ...(rowCuts && { rowBreaks: rowCuts }), ...(columnCuts && { columnBreaks: columnCuts }),
    ...(firstPageNumber !== undefined && { firstPageNumber }), ...(decorations && { pageText: decorations }),
    ...(horizontalCentered && { horizontalCentered }), ...(verticalCentered && { verticalCentered }),
    margins: Object.freeze({ left: margins.left, right: margins.right, top: margins.top, bottom: margins.bottom,
      ...(header !== defaultWorkbookPrintTextMargin && { header }), ...(footer !== defaultWorkbookPrintTextMargin && { footer }) }),
    scaling: copyScaling(scaling), gridlines, pageOrder
  });
}

/** @param ref - User or native interval such as $1:$3 or A:B. @param axis - Excel reference axis. @returns Inclusive indices. */
export function parseWorkbookPrintTitles(ref: string, axis: "row" | "column"): WorkbookAxisSpan {
  const pattern = axis === "row" ? /^\$?([1-9]\d{0,6})(?::\$?([1-9]\d{0,6}))?$/u : /^\$?([A-Z]{1,3})(?::\$?([A-Z]{1,3}))?$/iu;
  const match = pattern.exec(ref.trim());
  if (!match) throw new WorkbookError("invalid-input", axis === "row" ? "请输入行范围，例如 1:3。" : "请输入列范围，例如 A:B。");
  const first = axis === "row" ? Number(match[1]) - 1 : parseWorkbookColumn(match[1]!);
  const last = axis === "row" ? Number(match[2] ?? match[1]) - 1 : parseWorkbookColumn(match[2] ?? match[1]!);
  return copyTitles({ first, last }, axis === "row" ? workbookRows : workbookColumns)!;
}

/** @param ref - Ordered cell rectangle or whole-axis reference. @returns Sheet-relative coordinates. */
export function parseWorkbookPrintArea(ref: string): WorkbookPrintArea {
  const input = ref.trim();
  if (/^\$?[A-Z]{1,3}:\$?[A-Z]{1,3}$/iu.test(input)) {
    const { first, last } = parseWorkbookPrintTitles(input, "column");
    return { startRow: 0, endRow: workbookRows - 1, startColumn: first, endColumn: last };
  }
  if (/^\$?[1-9]\d*:\$?[1-9]\d*$/u.test(input)) {
    const { first, last } = parseWorkbookPrintTitles(input, "row");
    return { startRow: first, endRow: last, startColumn: 0, endColumn: workbookColumns - 1 };
  }
  const { startRow, endRow, startColumn, endColumn } = parseWorkbookRange("", input);
  return { startRow, endRow, startColumn, endColumn };
}

/** @param area - Sheet-relative range. @param absolute - Whether to include native dollar markers. @returns Excel range text. */
export function formatWorkbookPrintArea({ startRow, endRow, startColumn, endColumn }: WorkbookPrintArea, absolute = false): string {
  const dollar = absolute ? "$" : "";
  const start = dollar + formatWorkbookColumn(startColumn), end = dollar + formatWorkbookColumn(endColumn);
  const first = dollar + (startRow + 1), last = dollar + (endRow + 1);
  if (!startRow && endRow === workbookRows - 1) return start + ":" + end;
  if (!startColumn && endColumn === workbookColumns - 1) return first + ":" + last;
  return start === end && first === last ? start + first : start + first + ":" + end + last;
}

/** @param span - Inclusive title range. @param axis - Excel reference axis.
 * @param absolute - Whether to include native dollar markers. @returns Excel title range text. */
export function formatWorkbookPrintTitles(span: WorkbookAxisSpan, axis: "row" | "column", absolute = false): string {
  const { first, last } = span;
  const dollar = absolute ? "$" : "";
  return axis === "row" ? dollar + (first + 1) + ":" + dollar + (last + 1)
    : dollar + formatWorkbookColumn(first) + ":" + dollar + formatWorkbookColumn(last);
}

/** @param span - Authored interval. @param splice - Edit on its axis. @returns The remaining continuous title span. */
function relocatePrintTitles(span: WorkbookAxisSpan | undefined, splice: WorkbookAxisSplice): WorkbookAxisSpan | undefined {
  if (!span) return;
  const spans = mapWorkbookAxisSpan(span, splice);
  return spans.length ? { first: spans[0]!.first, last: spans.at(-1)!.last } : undefined;
}

/** @param layout - Print metadata before the row or column edit. @param splice - Owning worksheet edit.
 * @returns Print references at their new coordinates. */
export function relocateWorkbookPrintLayout(layout: WorkbookWorksheetPrintLayout | undefined, splice: WorkbookAxisSplice): WorkbookWorksheetPrintLayout | undefined {
  if (!layout) return;
  const key = splice.axis === "row" ? "titleRows" : "titleColumns";
  const title = relocatePrintTitles(layout[key], splice);
  const row = splice.axis === "row";
  const areas = layout.areas.flatMap(area => {
    const first = row ? area.startRow : area.startColumn, last = row ? area.endRow : area.endColumn;
    if (first === 0 && last === workbookAxisLength(splice.axis) - 1) return [area];
    const moved = mapWorkbookRange({ ...area, sheetId: splice.sheetId }, splice);
    return moved ? [moved] : [];
  });
  const breaksKey = row ? "rowBreaks" : "columnBreaks";
  const breaks = layout[breaksKey]?.flatMap(position => {
    const moved = mapWorkbookAxisPosition(position, splice);
    return moved ? [moved] : [];
  });
  const next = copyWorkbookPrintLayout({ ...layout, [key]: title, [breaksKey]: breaks, areas,
    ...(row && { bottomTitleRows: relocatePrintTitles(layout.bottomTitleRows, splice) }) });
  return sameWorkbookPrintLayout(layout, next) ? layout : next;
}
