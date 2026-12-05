import { formatWorkbookColumn, sameWorkbookNamedViews, sameWorkbookPrintLayout, type WorkbookAxisMove, type WorkbookCalculationSettings,
  type WorkbookCellShift, type WorkbookWorksheetChange, type WorkbookWorksheetViewChange } from "@quirekit/workbook";
import { describeWorkbookDashboard } from "../presentation/dashboards";
import { describeWorkbookPrintLayout } from "../presentation/print";
import { describeWorkbookSortCriteria } from "../presentation/sorts";
import { presentWorkbookRange } from "../view";

/** @param settings - Options at one side of a workbook-wide change. @returns A review of the calculation settings. */
export function describeWorkbookCalculation(settings: WorkbookCalculationSettings): string {
  const savePolicy = settings.mode === "manual"
    ? ` Recalculation before saving is ${settings.recalculateBeforeSave ? "enabled" : "disabled"}.` : "";
  const precision = settings.precisionAsDisplayed
    ? " The workbook calculates at displayed precision. Stored numeric values are rounded to their number formats."
    : " The workbook calculates at full precision.";
  return `Workbook calculation is ${settings.mode ?? "automatic"}. Iteration is ${settings.iterativeCalculation ? "enabled" : "disabled"}, with at most ${settings.maxIterations} rounds and a maximum change of ${settings.maxChange}.${savePolicy}${precision}`;
}

/** @param change - Exact saved settings before and after. @param sheet - Visible worksheet name. @returns User review summary. */
export function describeWorksheetViewChange({ before, after, sheetId }: WorkbookWorksheetViewChange, sheet: string): string {
  const updates = [];
  if (before.freeze.rows !== after.freeze.rows || before.freeze.columns !== after.freeze.columns) {
    const { rows, columns } = after.freeze;
    const axes = [
      ...(rows ? [`${rows} leading row${rows === 1 ? "" : "s"}`] : []),
      ...(columns ? [`${columns} leading column${columns === 1 ? "" : "s"}`] : [])
    ];
    updates.push(axes.length ? `Freeze ${axes.join(" and ")}` : "Unfreeze the panes");
  }
  if (before.showGridlines !== after.showGridlines) updates.push(after.showGridlines ? "Show gridlines" : "Hide gridlines");
  if (before.showHeadings !== after.showHeadings) updates.push(after.showHeadings ? "Show row and column headings" : "Hide row and column headings");
  if (before.zoomPercent !== after.zoomPercent) updates.push(`Set zoom to ${after.zoomPercent}%`);
  if (before.backgroundAssetId !== after.backgroundAssetId) {
    updates.push(after.backgroundAssetId ? "Set the repeating worksheet background" : "Remove the worksheet background");
  }
  if (!sameWorkbookPrintLayout(before.printLayout, after.printLayout)) updates.push(describeWorkbookPrintLayout(after.printLayout));
  if (!sameWorkbookNamedViews(before.namedViews, after.namedViews)) {
    const previous = new Map(before.namedViews?.map(view => [view.id, view]));
    const next = new Map(after.namedViews?.map(view => [view.id, view]));
    const changes: string[] = [];
    for (const [id, view] of next) {
      const earlier = previous.get(id);
      if (!earlier) changes.push(`Save named sheet view "${view.name}"`);
      else if (earlier.name !== view.name) changes.push(`Rename named sheet view "${earlier.name}" to "${view.name}"`);
      if (earlier && JSON.stringify(earlier.filters) !== JSON.stringify(view.filters)) changes.push(`Update view settings for "${view.name}"`);
      const oldScopes = new Map(earlier?.filters.map(filter => [filter.tableId, filter.sort]));
      for (const { tableId, range, sort } of view.filters.slice(0, 8)) {
        if (JSON.stringify(sort) === JSON.stringify(oldScopes.get(tableId))) continue;
        const address = presentWorkbookRange({ ...range, sheetId }).range;
        changes.push(sort ? `Sort ${address} in "${view.name}" by ${describeWorkbookSortCriteria(sort)}` : `Remove the sort for ${address} in "${view.name}"`);
      }
    }
    for (const [id, view] of previous) if (!next.has(id)) changes.push(`Remove named sheet view "${view.name}"`);
    updates.push(...changes.slice(0, 5));
    if (changes.length > 5) updates.push(`${changes.length - 5} more named view changes`);
  }
  if (updates.length === 0) return `Move the saved scroll position in "${sheet}".`;
  return `Update the view of "${sheet}". ${updates.join(". ")}.`;
}

/** @param change - Reviewed worksheet directory change. @param sheetNames - Visible source worksheet names.
 * @returns The action and its target in the current workbook. */
export function describeWorksheetChange(change: WorkbookWorksheetChange, sheetNames: ReadonlyMap<string, string>): string {
  const { before, after, sourceSheetId } = change;
  if (after?.dashboard && (!before || JSON.stringify(before.dashboard) !== JSON.stringify(after.dashboard))) {
    return describeWorkbookDashboard(change, sheetNames);
  }
  if (!after) return `Delete worksheet "${before!.name}".`;
  if (!before) {
    const source = sourceSheetId && sheetNames.get(sourceSheetId);
    const action = source ? `Duplicate "${source}" as` : "Add worksheet";
    return `${action} "${after.name}" at position ${after.index + 1}.`;
  }
  if (before.name !== after.name) return `Rename worksheet "${before.name}" to "${after.name}".`;
  if ((before.visibility ?? "visible") !== (after.visibility ?? "visible")) {
    return after.visibility === "hidden" ? `Hide worksheet "${after.name}".` : `Unhide worksheet "${after.name}".`;
  }
  if (before.tabColor !== after.tabColor) {
    return after.tabColor ? `Set the tab color of "${after.name}" to ${after.tabColor}.` : `Clear the tab color of "${after.name}".`;
  }
  return `Move worksheet "${after.name}" to position ${after.index + 1}.`;
}

/** @param move - Planned replacement of whole bands. @param sheetNames - Readable sheet names. @returns The source and destination for review. */
export function describeAxisMove({ axis, sheetId, index, destination, count }: WorkbookAxisMove, sheetNames: ReadonlyMap<string, string>): string {
  const label = axis === "row" ? (value: number) => String(value + 1) : formatWorkbookColumn;
  const from = count === 1 ? label(index) : `${label(index)}–${label(index + count - 1)}`;
  const to = count === 1 ? label(destination) : `${label(destination)}–${label(destination + count - 1)}`;
  return `Move ${axis}${count === 1 ? "" : "s"} ${from} to ${to} on ${sheetNames.get(sheetId) ?? sheetId}. The destination is replaced and source positions outside it are cleared.`;
}

/** @param shift - Proposed regional change. @param sheetNames - Visible worksheet names.
 * @returns Range, action, and direction for user review. */
export function describeCellShift(shift: WorkbookCellShift, sheetNames: ReadonlyMap<string, string>): string {
  const action = shift.direction === "down" || shift.direction === "right" ? "Insert" : "Delete";
  const sheet = sheetNames.get(shift.sheetId) ?? shift.sheetId;
  return `${action} cells in "${sheet}" ${presentWorkbookRange(shift).range} and shift the other cells ${shift.direction}.`;
}
