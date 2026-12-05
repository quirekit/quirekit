import { formatWorkbookColumn } from "@quirekit/workbook";
import { presentWorkbookChart } from "../../chart";
import { presentWorkbookDashboard } from "../../presentation/dashboards";
import { presentWorkbookDefinedName } from "../../presentation/names";
import { presentWorkbookPicture } from "../../presentation/pictures";
import { presentWorkbookPivot } from "../../presentation/pivots";
import { presentWorkbookPrintLayout } from "../../presentation/print";
import { presentWorkbookShape } from "../../presentation/shapes";
import { presentWorkbookSorts } from "../../presentation/sorts";
import { presentWorkbookStructuredTables } from "../../presentation/tables";
import { issueWorkbookRange } from "../../target";
import type { QuireAiWorkbookPort, WorkbookAiRequest } from "../../types";
import { boundWorkbookPage, presentWorkbookRange } from "../../view";
import type { WorkbookDirectoryRead } from "./types";

/** @param workbook - Captured published or staged view. @param request - Request owning the range references.
 * @param input - Directory or named item-list view. @returns Bounded workbook metadata or one kind of object. */
export function readWorkbookDirectory(workbook: QuireAiWorkbookPort, request: WorkbookAiRequest, input: WorkbookDirectoryRead): object {
  const { sheets, charts = [], pictures = [], shapes = [], definedNames = [], pivotTables = [], structuredTables = [], ...outline } = workbook.directory();
  if ("structuredTables" in input) {
    if (input.structuredTables.sheetId !== undefined) workbook.sheetName(input.structuredTables.sheetId);
    return { revision: outline.revision, ...presentWorkbookStructuredTables(structuredTables, input.structuredTables) };
  }
  if ("namedViews" in input) {
    const { sheetId, offset = 0, limit = 12 } = input.namedViews;
    workbook.sheetName(sheetId);
    const views = sheets.find(sheet => sheet.id === sheetId)?.view?.namedViews ?? [];
    const entries = views.slice(offset, offset + Math.min(limit, 12)).map(({ id, name, filters }) => ({
      id, name, filters: filters.map(({ tableId, range, columns, sort }) => ({ ...(tableId && { tableId }),
        range: presentWorkbookRange({ ...range, sheetId }).range, filteredColumns: columns.map(({ column }) => formatWorkbookColumn(column)),
        ...(sort && { sort }) }))
    }));
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < views.length ? following : null);
    return { revision: outline.revision, sheetId, namedViewCount: views.length, namedViews: page.entries, nextOffset: page.nextOffset };
  }
  if ("charts" in input) {
    const { sheetId, offset = 0, limit = 20 } = input.charts;
    if (sheetId !== undefined) workbook.sheetName(sheetId);
    const scope = sheetId === undefined ? charts : charts.filter(chart => chart.anchor.sheetId === sheetId);
    const entries = scope.slice(offset, offset + Math.min(limit, 20)).map(presentWorkbookChart);
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < scope.length ? following : null);
    return { revision: outline.revision, chartCount: scope.length, charts: page.entries, nextOffset: page.nextOffset };
  }
  if ("pictures" in input) {
    const { sheetId, offset = 0, limit = 20 } = input.pictures;
    if (sheetId !== undefined) workbook.sheetName(sheetId);
    const scope = sheetId === undefined ? pictures : pictures.filter(picture => picture.anchor.sheetId === sheetId);
    const entries = scope.slice(offset, offset + Math.min(limit, 20)).map(presentWorkbookPicture);
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < scope.length ? following : null);
    return { revision: outline.revision, pictureCount: scope.length, pictures: page.entries, nextOffset: page.nextOffset };
  }
  if ("shapes" in input) {
    const { sheetId, offset = 0, limit = 12 } = input.shapes;
    if (sheetId !== undefined) workbook.sheetName(sheetId);
    const scope = sheetId === undefined ? shapes : shapes.filter(shape => shape.anchor.sheetId === sheetId);
    const entries = scope.slice(offset, offset + Math.min(limit, 12)).map(presentWorkbookShape);
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < scope.length ? following : null);
    return { revision: outline.revision, shapeCount: scope.length, shapes: page.entries, nextOffset: page.nextOffset };
  }
  if ("dashboards" in input) {
    const { sheetId, offset = 0, limit = 8 } = input.dashboards;
    const scope = (workbook.worksheets?.() ?? []).filter(sheet => sheet.dashboard && (sheetId === undefined || sheet.id === sheetId));
    if (sheetId !== undefined) workbook.sheetName(sheetId);
    const entries = scope.slice(offset, offset + Math.min(limit, 8)).map(presentWorkbookDashboard);
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < scope.length ? following : null);
    return { revision: outline.revision, dashboardCount: scope.length, dashboards: page.entries, nextOffset: page.nextOffset };
  }
  if ("pivotTables" in input) {
    const { sheetId, offset = 0, limit = 12 } = input.pivotTables;
    if (sheetId !== undefined) workbook.sheetName(sheetId);
    const scope = sheetId === undefined ? pivotTables : pivotTables.filter(table => table.output.sheetId === sheetId);
    const entries = scope.slice(offset, offset + Math.min(limit, 12)).map(table => ({ ...presentWorkbookPivot(table),
      sourceRef: issueWorkbookRange(request, table.source), outputRef: issueWorkbookRange(request, table.output) }));
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < scope.length ? following : null);
    return { revision: outline.revision, pivotTableCount: scope.length, pivotTables: page.entries, nextOffset: page.nextOffset };
  }
  const visibleNames = definedNames.filter(name => !name.hidden);
  if ("definedNames" in input) {
    const { offset = 0, limit = 20 } = input.definedNames;
    const entries = visibleNames.slice(offset, offset + Math.min(limit, 20)).map(name => presentWorkbookDefinedName(name, id => workbook.sheetName(id)));
    const following = offset + entries.length;
    const page = boundWorkbookPage(entries, offset, following < visibleNames.length ? following : null);
    return { revision: outline.revision, definedNameCount: visibleNames.length, definedNames: page.entries, nextOffset: page.nextOffset };
  }
  const offset = input.directory?.offset ?? 0;
  const limit = Math.min(input.directory?.limit ?? 50, 50);
  const entries = sheets.slice(offset, offset + limit).map(sheet => {
    const { scrollAnchor, printLayout, namedViews, ...settings } = sheet.view ?? {};
    const sorts = presentWorkbookSorts(sheet.sorts);
    const { advanced } = sheet.autoFilter ?? {};
    return {
      sheetId: sheet.id, name: sheet.name, ...(sheet.visibility && { visibility: sheet.visibility }), ...(sheet.tabColor && { tabColor: sheet.tabColor }),
      ...(sheet.dashboardComponents !== undefined && { dashboardComponents: sheet.dashboardComponents }),
      usedRange: sheet.usedRange ? presentWorkbookRange(sheet.usedRange).range : null,
      ref: sheet.usedRange ? issueWorkbookRange(request, sheet.usedRange) : null,
      ...(sheet.mergeResult && { mergeResult: { range: presentWorkbookRange(sheet.mergeResult).range,
        ref: issueWorkbookRange(request, sheet.mergeResult), autoRefresh: sheet.mergeAutoRefresh === true } }),
      ...(sheet.reconciliationRule && { hasReconciliationRule: true }),
      ...(sheet.autoFilter && { autoFilter: { ...sheet.autoFilter, range: presentWorkbookRange(sheet.autoFilter.range).range,
        ...(advanced && { advanced: { uniqueOnly: advanced.uniqueOnly,
          ...(advanced.criteria && { criteria: presentWorkbookRange(advanced.criteria).range }) } }) } }),
      ...(sorts.length && { sorts }),
      ...(sheet.view && { view: { ...settings,
        ...(namedViews?.length && { namedViewCount: namedViews.length }),
        ...(printLayout && { printLayout: presentWorkbookPrintLayout(printLayout) }),
        ...(scrollAnchor && { scrollAnchor: formatWorkbookColumn(scrollAnchor.column) + (scrollAnchor.row + 1) }) } })
    };
  });
  const following = offset + entries.length;
  const page = boundWorkbookPage(entries, offset, following < sheets.length ? following : null);
  return { ...outline, sheetCount: sheets.length, ...(charts.length && { chartCount: charts.length }),
    ...(pictures.length && { pictureCount: pictures.length }),
    ...(shapes.length && { shapeCount: shapes.length }),
    ...(pivotTables.length && { pivotTableCount: pivotTables.length }),
    ...(structuredTables.length && { structuredTableCount: structuredTables.length }),
    ...(visibleNames.length && { definedNameCount: visibleNames.length }), sheets: page.entries, nextOffset: page.nextOffset };
}
