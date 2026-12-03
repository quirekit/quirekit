import { InterceptorEffectEnum, type Univer } from "@univerjs/core";
import { INTERCEPTOR_POINT, SheetInterceptorService } from "@univerjs/sheets";
import { indexWorkbookRanges, type WorkbookAppearance, type WorkbookConditionalFormat, type WorkbookRange,
  type WorkbookRevisionEvent, type WorkbookSession, type WorkbookWorksheetPresentation } from "@quirekit/workbook";
import { gridConditionalValuesChanged } from "./refresh";

/** @param univer - Mounted grid services. @param unitId - The worksheet projection's owner.
 * @param sheets - Initial published rule lists. @param session - Current values and conditional colors.
 * @param appearance - Retained source rule information. @returns A revision handler for scale coverage and invalidation. */
export function bindGridColorScales(univer: Univer, unitId: string, sheets: readonly WorkbookWorksheetPresentation[], session: WorkbookSession,
  appearance: WorkbookAppearance | undefined) {
  const coverage = new Map<string, ReturnType<typeof indexWorkbookRanges<WorkbookRange>>>();

  /** @param sheetId - Rule owner. @param rules - Ordered canonical rules. */
  function replace(sheetId: string, rules: readonly WorkbookConditionalFormat[]): void {
    const ranges = rules.flatMap(rule => rule.predicate.kind === "colorScale" ? rule.ranges : []);
    ranges.sort((left, right) => left.startRow - right.startRow || left.startColumn - right.startColumn);
    if (ranges.length) coverage.set(sheetId, indexWorkbookRanges(ranges, range => range));
    else coverage.delete(sheetId);
  }
  for (const sheet of sheets) {
    const source = appearance?.sheets.get(sheet.id)?.conditionalPreviews;
    replace(sheet.id, source?.flatMap(rule => rule.kind === "format" ? [rule.format] : []) ?? sheet.conditionalFormats ?? []);
  }

  const binding = univer.__getInjector().get(SheetInterceptorService).intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
    displayOnly: true, effect: InterceptorEffectEnum.Style, priority: 9,
    handler(cell, { unitId: owner, subUnitId, row, col, workbook }, next) {
      const display = next(cell);
      const scan = owner === unitId ? coverage.get(subUnitId) : undefined;
      if (!scan || !display || !session.isOpen()) return display;
      const address = { sheetId: subUnitId, row, column: col };
      if (!scan({ sheetId: subUnitId, startRow: row, endRow: row, startColumn: col, endColumn: col }, () => true)) return display;
      // Paint the canonical winner over the native composition so filtering and the visible cell use identical RGB values.
      const fill = session.readConditionalColors(address)?.fill;
      if (!fill) return display;
      const style = workbook.getStyles().get(display.s);
      if (style?.bg?.rgb === fill) return display;
      return { ...display, s: { ...style, bg: { rgb: fill } } };
    }
  });
  univer.onDispose(() => binding.dispose());

  /** @param event - Published workbook edit. @returns Sheets whose color coverage or numeric results changed. */
  return (event: WorkbookRevisionEvent): Set<string> => {
    const dirty = new Set<string>();
    for (const { sheetId, after } of event.receipt.conditionalFormatChanges ?? []) {
      const hadScale = coverage.has(sheetId);
      replace(sheetId, after);
      if (hadScale || coverage.has(sheetId)) dirty.add(sheetId);
    }
    if (coverage.size && gridConditionalValuesChanged(event)) {
      for (const sheetId of coverage.keys()) dirty.add(sheetId);
    }
    return dirty;
  };
}
