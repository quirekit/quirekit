import { BooleanNumber, DEFAULT_WORKSHEET_COLUMN_TITLE_HEIGHT, DEFAULT_WORKSHEET_ROW_TITLE_WIDTH, type IFreeze, type IWorksheetData } from "@univerjs/core";
import { isWorkbookSort, isWorkbookWorksheetMetadataChange, workbookDimensionVisibilityOrOutlineChanged, workbookFilterVisibilityChanged,
  type WorkbookFrozenPanes, type WorkbookRevisionEvent, type WorkbookWorksheetView } from "@quirekit/workbook";

/** @param freeze - Number of fixed rows and columns from the sheet origin. @returns Univer's two-pane boundary. */
export function frozenPanes(freeze: WorkbookFrozenPanes): IFreeze {
  return { ySplit: freeze.rows, xSplit: freeze.columns, startRow: freeze.rows || -1, startColumn: freeze.columns || -1 };
}

/** @param view - Published worksheet settings. @returns Initial browser grid configuration. */
export function projectWorkbookGridView(
  view: WorkbookWorksheetView
): Pick<IWorksheetData, "freeze" | "zoomRatio" | "showGridlines" | "rowHeader" | "columnHeader"> {
  const hidden = view.showHeadings ? BooleanNumber.FALSE : BooleanNumber.TRUE;
  return {
    freeze: frozenPanes(view.freeze), zoomRatio: view.zoomPercent / 100,
    showGridlines: view.showGridlines ? BooleanNumber.TRUE : BooleanNumber.FALSE,
    rowHeader: { width: DEFAULT_WORKSHEET_ROW_TITLE_WIDTH, hidden },
    columnHeader: { height: DEFAULT_WORKSHEET_COLUMN_TITLE_HEIGHT, hidden }
  };
}

/** @param event - Committed workbook change. @returns Whether the installed grid needs a new layout snapshot. */
export function requiresGridProjection(event: WorkbookRevisionEvent): boolean {
  return Boolean(event.positionEdits?.some(edit => !isWorkbookSort(edit)) || event.receipt.restoredFromRevision !== undefined
    || event.receipt.worksheetChanges?.some(change => !isWorkbookWorksheetMetadataChange(change))
    || event.receipt.dimensionChanges?.some(({ before, after }) => workbookDimensionVisibilityOrOutlineChanged(before, after))
    || event.receipt.viewChanges?.some(({ before, after }) => before.showHeadings !== after.showHeadings));
}

/** @param event - Published filter or table transitions. @returns Whether a filter can change logical row geometry. */
export function workbookGridFiltersChanged(event: WorkbookRevisionEvent): boolean {
  return Boolean(event.filterChanges?.some(({ before, after }) => workbookFilterVisibilityChanged(before, after))
    || event.receipt.structuredTableChanges?.some(({ before, after }) => workbookFilterVisibilityChanged(before?.filter, after?.filter)));
}
