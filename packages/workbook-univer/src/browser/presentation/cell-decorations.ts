import { BooleanNumber, CellValueType, type Univer } from "@univerjs/core";
import { BEFORE_CELL_EDIT, INTERCEPTOR_POINT, InterceptCellContentPriority, SheetInterceptorService } from "@univerjs/sheets";
import { formatWorkbookProgressEntry, indexWorkbookValidationRules, sameWorkbookValidations, workbookProgressNumberFormat, workbookTextValidationHref,
  type WorkbookCellChange, type WorkbookSession, type WorkbookWorksheetPresentation, type WorkbookValidationChange, type WorkbookValidationRule } from "@quirekit/workbook";
import type { UniverGridWorkbook } from "../types";
import { decorateGridListLabels } from "./dropdown/labels";
import { refreshGridCellAppearance } from "./refresh";

/** @param rules - All worksheet entry rules. @returns Rules with a distinct visual treatment in the grid. */
function gridRules(rules: readonly WorkbookValidationRule[] = []): readonly WorkbookValidationRule[] {
  return rules.filter(({ definition }) => definition.type === "progress" || definition.type === "url"
    || definition.type === "email" || definition.type === "list" && definition.optionColors !== undefined);
}

/** @param univer - Mounted grid runtime. @param grid - Workbook projection.
 * @param sheets - Initial validation and link metadata. @param session - Canonical sparse link reader.
 * @returns Display, editor bindings and cache invalidation for affected sheets. */
export function bindGridCellDecorations(univer: Univer, grid: UniverGridWorkbook, sheets: readonly WorkbookWorksheetPresentation[], session: WorkbookSession) {
  const unitId = grid.getId();
  const areas = new Map<string, ReturnType<typeof indexWorkbookValidationRules>>();
  const linkCounts = new Map<string, number>();
  let release: (() => void) | undefined;

  /** @param sheetId - Rule owner. @param rules - Relevant sparse rules in current coordinates. */
  function replace(sheetId: string, rules: readonly WorkbookValidationRule[]): void {
    if (rules.length) areas.set(sheetId, indexWorkbookValidationRules(rules));
    else areas.delete(sheetId);
  }

  /** Installs display-only cell formats and a percent-aware native edit buffer. */
  function sync(): void {
    if (!areas.size && !linkCounts.size) { release?.(); release = undefined; return; }
    if (release) return;
    const service = univer.__getInjector().get(SheetInterceptorService);
    const display = service.intercept(INTERCEPTOR_POINT.CELL_CONTENT, {
      displayOnly: true, priority: InterceptCellContentPriority.NUMFMT + 0.5,
      handler(cell, location, next) {
        const { unitId: owner, subUnitId, row, col, workbook, rawData } = location;
        if (owner !== unitId || !cell) return next(cell);
        const explicit = linkCounts.has(subUnitId) && session.isOpen() && session.readHyperlink({ sheetId: subUnitId, row, column: col });
        const definition = areas.get(subUnitId)?.(subUnitId, row, col);
        const type = definition?.type;
        const percent = type === "progress" && rawData?.t === CellValueType.NUMBER;
        const derived = rawData?.t === CellValueType.STRING && workbookTextValidationHref(type, rawData.v) !== undefined;
        const style = percent || explicit || derived ? workbook.getStyles().get(cell.s) ?? {} : undefined;
        const result = next(style ? { ...cell, s: { ...style,
          ...(percent && { n: { pattern: workbookProgressNumberFormat } }),
          ...((explicit || derived) && { cl: explicit && style.cl ? style.cl : { rgb: "#2563EB" }, ul: { s: BooleanNumber.TRUE } })
        } } : cell);
        return result && rawData && definition?.type === "list" ? decorateGridListLabels(result, rawData, definition) : result;
      }
    });
    const edit = service.writeCellInterceptor.intercept(BEFORE_CELL_EDIT, {
      handler(value, location, next) {
        const result = next(value);
        const { unitId: owner, subUnitId, row, col, worksheet } = location;
        if (owner !== unitId || areas.get(subUnitId)?.(subUnitId, row, col)?.type !== "progress") return result;
        const raw = worksheet.getCellRaw(row, col);
        if (raw?.f || raw?.p || raw?.t !== CellValueType.NUMBER || raw.v == null) return result;
        // The native editor uses percentage points. The shared workbook parser supplies the unit on commit.
        return { ...result, t: CellValueType.NUMBER, isPercentFormat: false,
          v: formatWorkbookProgressEntry(Number(raw.v)).slice(0, -1) };
      }
    });
    release = () => { display.dispose(); edit(); };
  }

  for (const { id, validations, hyperlinks } of sheets) {
    replace(id, gridRules(validations));
    if (hyperlinks?.length) linkCounts.set(id, hyperlinks.length);
  }
  sync();
  return {
    /** @param cells - Sparse cell patches. @param rulesChanged - Validation rules for affected worksheets. */
    update(cells: readonly WorkbookCellChange[], rulesChanged: readonly WorkbookValidationChange[] = []): void {
      const touched = new Set<string>();
      for (const { address: { sheetId }, hyperlink } of cells) {
        if (!hyperlink) continue;
        const count = (linkCounts.get(sheetId) ?? 0) + Number(hyperlink.after !== null) - Number(hyperlink.before !== null);
        if (count) linkCounts.set(sheetId, count);
        else linkCounts.delete(sheetId);
        touched.add(sheetId);
      }
      for (const { sheetId, before, after } of rulesChanged) {
        const rules = gridRules(after);
        if (sameWorkbookValidations(gridRules(before), rules)) continue;
        replace(sheetId, rules);
        touched.add(sheetId);
      }
      // Cell layout caches may still contain the old text decoration. This keeps the current grid and viewport.
      if (!touched.size) return;
      sync();
      refreshGridCellAppearance(univer, grid, [...touched]);
    },
    /** Releases grid-local interceptors. */
    dispose(): void { release?.(); }
  };
}
