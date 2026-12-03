import { LifecycleService, LifecycleStages, Rectangle,
  type ICellDataForSheetInterceptor, type IDisposable, type IRange, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { ConditionalFormattingIcon, type IIconSetCellData, type IIconSetType } from "@univerjs/sheets-conditional-formatting";
import { INTERCEPTOR_POINT, SheetInterceptorService } from "@univerjs/sheets";
import { indexWorkbookRanges, type WorkbookAppearance, type WorkbookConditionalFormat, type WorkbookRange,
  type WorkbookRevisionEvent, type WorkbookSession, type WorkbookWorksheetPresentation } from "@quirekit/workbook";
import { filter, take } from "rxjs";
import { projectGridRuleRanges } from "../../row-view/coordinates";
import type { WorkbookGridFilterView } from "../../types";
import { gridConditionalValuesChanged } from "../refresh";
import { gridConditionalIconIndex, gridConditionalIconMetrics } from "./assets";

/** @param univer - Mounted worksheet services. @param api - Native renderer registry. @param unitId - Grid owner.
 * @param sheets - Initial worksheet state. @param session - Canonical values and icon classification.
 * @param appearance - Any retained read-only rule list. @returns A revision subscription for icon coverage. */
export function bindGridConditionalIcons(univer: Univer, api: FUniver, unitId: string, sheets: readonly WorkbookWorksheetPresentation[],
  session: WorkbookSession, appearance: WorkbookAppearance | undefined, view?: WorkbookGridFilterView) {
  const coverage = new Map<string, ReturnType<typeof indexWorkbookRanges<WorkbookRange>>>();
  const injector = univer.__getInjector();
  /** @param sheetId - Rule owner. @param rules - Published conditions. */
  function replace(sheetId: string, rules: readonly WorkbookConditionalFormat[]): void {
    const ranges = rules.flatMap(rule => rule.predicate.kind === "iconSet" ? rule.ranges : []);
    ranges.sort((left, right) => left.startRow - right.startRow || left.startColumn - right.startColumn);
    if (ranges.length) coverage.set(sheetId, indexWorkbookRanges(ranges, range => range));
    else coverage.delete(sheetId);
  }
  for (const sheet of sheets) {
    const retained = appearance?.sheets.get(sheet.id)?.conditionalPreviews;
    replace(sheet.id, retained?.flatMap(entry => entry.kind === "format" ? [entry.format] : []) ?? sheet.conditionalFormats ?? []);
  }

  const layer = new ConditionalFormattingIcon();
  layer.uKey = "quirekit-conditional-icons";
  layer.setRenderRangeResolver((owner, sheetId, windows) => {
    const visit = owner === unitId ? coverage.get(sheetId) : undefined;
    if (!visit) return [];
    const visible: IRange[] = [];
    const placement = view?.rowProjection?.(sheetId);
    for (const window of windows) visible.push(...projectGridRuleRanges(placement, { ...window, sheetId }, source => {
      const ranges: WorkbookRange[] = [];
      visit(source, range => { ranges.push(range); return false; });
      return ranges;
    }));
    return visible.length > 1 ? Rectangle.mergeRanges(visible) : visible;
  });
  let installed: IDisposable | undefined;
  const lifecycle = injector.get(LifecycleService);
  const ready = lifecycle.lifecycle$.pipe(filter(stage => stage >= LifecycleStages.Rendered), take(1)).subscribe(() => {
    installed = api.registerSheetMainExtension(unitId, layer);
    layer.parent?.makeDirty(true);
  });
  const labels = injector.get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    displayOnly: true, priority: 8,
    handler(cell, { unitId: owner, subUnitId: sheetId, row, col }, next) {
      const display = next(cell);
      const visit = owner === unitId ? coverage.get(sheetId) : undefined;
      if (!visit || !display || !session.isOpen()
        || !visit({ sheetId, startRow: row, endRow: row, startColumn: col, endColumn: col }, () => true)) return display;
      const icon = session.readConditionalIcon({ sheetId, row, column: col });
      if (!icon) return display;
      const { size, inset } = gridConditionalIconMetrics;
      const result: IIconSetCellData & ICellDataForSheetInterceptor = {
        ...display, iconSet: { iconType: icon.set as IIconSetType, iconId: String(gridConditionalIconIndex(icon)), isShowValue: icon.showValue },
        fontRenderExtension: { ...display.fontRenderExtension, leftOffset: Math.max(display.fontRenderExtension?.leftOffset ?? 0, size + inset),
          ...(!icon.showValue && { isSkip: true }) }
      };
      return result;
    }
  });
  univer.onDispose(() => { labels.dispose(); ready.unsubscribe(); installed?.dispose(); layer.dispose(); });

  /** @param event - Published revision. @returns Sheets whose native icon projection can change. */
  return (event: WorkbookRevisionEvent): Set<string> => {
    const dirty = new Set<string>();
    for (const { sheetId, after } of event.receipt.conditionalFormatChanges ?? []) {
      const hadIcons = coverage.has(sheetId);
      replace(sheetId, after);
      if (hadIcons || coverage.has(sheetId)) dirty.add(sheetId);
    }
    if (coverage.size && gridConditionalValuesChanged(event)) for (const sheetId of coverage.keys()) dirty.add(sheetId);
    return dirty;
  };
}
