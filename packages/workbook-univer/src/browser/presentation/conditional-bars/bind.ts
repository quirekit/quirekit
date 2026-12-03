import { CellValueType, LifecycleService, LifecycleStages, type IDisposable, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { INTERCEPTOR_POINT, SheetInterceptorService } from "@univerjs/sheets";
import { createWorkbookConditionalBarReader, indexWorkbookValidationRules, workbookConditionalBarRules,
  type WorkbookAddress, type WorkbookAppearance, type WorkbookCellResult, type WorkbookConditionalFormat, type WorkbookRevisionEvent,
  type WorkbookSession, type WorkbookWorksheetPresentation, type WorkbookValidationRule } from "@quirekit/workbook";
import { filter, take } from "rxjs";
import type { UniverGridWorkbook } from "../../types";
import { projectGridRuleRanges } from "../../row-view/coordinates";
import type { WorkbookGridFilterView } from "../../types";
import { gridConditionalValuesChanged } from "../refresh";
import { GridConditionalBars } from "./layer";

/** @param univer - Mounted render and cell services. @param api - Grid extension registry. @param grid - Mounted workbook facade.
 * @param sheets - Initial published sheet metadata. @param session - Values, history and calculation authority.
 * @param appearance - Retained source-only rules. @returns Revision subscriber for data bar geometry and labels. */
export function bindGridConditionalBars(univer: Univer, api: FUniver, grid: UniverGridWorkbook, sheets: readonly WorkbookWorksheetPresentation[],
  session: WorkbookSession, appearance: WorkbookAppearance | undefined, view?: WorkbookGridFilterView) {
  const unitId = grid.getId(), injector = univer.__getInjector();
  const rules = new Map<string, readonly WorkbookConditionalFormat[]>();
  const compiled = new Map<string, ReturnType<typeof createWorkbookConditionalBarReader>>();
  const progress = new Map<string, ReturnType<typeof indexWorkbookValidationRules>>();

  /** @param sheetId - Rule owner. @param list - Active conditional rule order. */
  function updateRules(sheetId: string, list: readonly WorkbookConditionalFormat[]): void {
    compiled.delete(sheetId);
    if (list.some(rule => rule.predicate.kind === "dataBar")) rules.set(sheetId, list);
    else rules.delete(sheetId);
  }

  /** @param sheetId - Validation owner. @param list - Published column or cell validation. */
  function updateProgress(sheetId: string, list: readonly WorkbookValidationRule[]): void {
    const coverage = list.filter(({ definition }) => definition.type === "progress");
    if (coverage.length) progress.set(sheetId, indexWorkbookValidationRules(coverage));
    else progress.delete(sheetId);
  }

  for (const sheet of sheets) {
    const previews = appearance?.sheets.get(sheet.id)?.conditionalPreviews;
    updateRules(sheet.id, workbookConditionalBarRules(sheet.conditionalFormats ?? [], previews));
    updateProgress(sheet.id, sheet.validations ?? []);
  }

  /** @param sheetId - Current physical worksheet. @returns Shared numeric scale and indexed coverage for this revision. */
  function forSheet(sheetId: string) {
    const list = rules.get(sheetId);
    if (!list) return;
    let reader = compiled.get(sheetId);
    if (!reader) {
      reader = createWorkbookConditionalBarReader(list, address => session.readCell(address).result,
        id => session.conditionalPreviewMatches(sheetId, id), (id, formula) => session.conditionalThreshold(sheetId, id, formula));
      compiled.set(sheetId, reader);
    }
    return reader;
  }

  /** @param address - Target grid cell. @param result - Numeric cell data already available from the grid.
   * @returns Bar unless a progress column owns the same cell. */
  function barAt(address: WorkbookAddress, result?: WorkbookCellResult) {
    const { sheetId, row, column } = address;
    if (!rules.has(sheetId) || progress.get(sheetId)?.(sheetId, row, column)) return;
    return forSheet(sheetId)?.at(address, result);
  }

  const layer = new GridConditionalBars(window => {
    const reader = forSheet(window.sheetId);
    return reader && projectGridRuleRanges(view?.rowProjection?.(window.sheetId), window, source => reader.ranges(source));
  }, address => barAt(view?.rowProjection?.(address.sheetId)?.source(address) ?? address));
  let registration: IDisposable | undefined;
  const lifecycle = injector.get(LifecycleService);
  const subscription = lifecycle.lifecycle$.pipe(filter(stage => stage >= LifecycleStages.Rendered), take(1)).subscribe(() => {
    registration = api.registerSheetMainExtension(unitId, layer);
    layer.parent?.makeDirty(true);
  });
  const labels = injector.get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    displayOnly: true, priority: 9,
    handler(cell, { unitId: owner, subUnitId, row, col, rawData }, next) {
      const displayed = next(cell);
      if (owner !== unitId || !displayed || !rules.has(subUnitId) || rawData?.t !== CellValueType.NUMBER || rawData.v == null) return displayed;
      const bar = barAt({ sheetId: subUnitId, row, column: col }, { status: "value", value: Number(rawData.v) });
      if (bar?.showValue !== false) return displayed;
      return { ...displayed, fontRenderExtension: { ...displayed.fontRenderExtension, isSkip: true } };
    }
  });
  univer.onDispose(() => { labels.dispose(); subscription.unsubscribe(); registration?.dispose(); layer.dispose(); });

  /** @param event - Published edit. @returns Sheets with bars whose rules or numbers may have changed. */
  return (event: WorkbookRevisionEvent): Set<string> => {
    const dirty = new Set<string>();
    for (const { sheetId, after } of event.receipt.conditionalFormatChanges ?? []) {
      const before = rules.has(sheetId);
      updateRules(sheetId, after);
      if (before || rules.has(sheetId)) dirty.add(sheetId);
    }
    for (const { sheetId, after } of event.receipt.validationChanges ?? []) {
      updateProgress(sheetId, after);
      if (rules.has(sheetId)) dirty.add(sheetId);
    }
    // Cross-sheet formula results may change after an input edit. Keep lazy scales, but only within the published revision.
    if (rules.size && gridConditionalValuesChanged(event)) {
      compiled.clear();
      for (const sheetId of rules.keys()) dirty.add(sheetId);
    }
    return dirty;
  };
}
