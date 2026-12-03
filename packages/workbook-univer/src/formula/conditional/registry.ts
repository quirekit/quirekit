import { CellValueType, type ICellData, type Injector, type Nullable } from "@univerjs/core";
import { FormulaResultStatus, LexerTreeBuilder, OtherFormulaBizType, RegisterOtherFormulaService, type IDirtyUnitOtherFormulaMap } from "@univerjs/engine-formula";
import { formatWorkbookColumn, workbookConditionalCellFormula, workbookConditionalThresholdFormulas,
  type WorkbookAppearance, type WorkbookConditionalFormat, type WorkbookConditionalFormatChange,
  type WorkbookConditionalFormulaPreview, type WorkbookConditionalPreviewMatches, type WorkbookWorksheetPresentation } from "@quirekit/workbook";
import { evaluationRanges, projectPositionFunctions } from "./geometry";

/** @param cell - Predicate result at a target cell. @returns Whether Excel applies the rule at this position. */
function matches(cell: Nullable<ICellData>): boolean {
  return (cell?.t === CellValueType.BOOLEAN || cell?.t === CellValueType.NUMBER)
    && typeof cell.v === "number" && Number.isFinite(cell.v) && cell.v !== 0;
}

/** One native calculation and how its offsets map into the browser's rule matrix. */
interface PreviewRegistration {
  /** Native formula registration. */
  readonly id: string;
  /** Authored expression and geometry of this registration. */
  readonly key: string;
  /** Difference between evaluation and drawing origins. */
  readonly rows: number;
  /** Difference between evaluation and drawing origins. */
  readonly columns: number;
  /** Whether the formula origin is outside its actual regions. */
  readonly synthetic: boolean;
}

type FormulaCondition = Pick<WorkbookConditionalFormulaPreview, "id" | "formula" | "ranges"> & { readonly scalar?: true };

const noMatches: WorkbookConditionalPreviewMatches = Object.freeze({});

/** @param ruleId - Rule within the sheet. @param formula - Authored threshold.
 * @returns A scalar lookup key outside the valid space of ordinary rule IDs. */
function thresholdKey(ruleId: string, formula: string): string {
  return JSON.stringify([ruleId, formula]);
}

/** @param rules - Canonical worksheet rules. @returns Formulas with their authored range order and anchor. */
function authoredConditions(rules: readonly WorkbookConditionalFormat[] | undefined): readonly FormulaCondition[] {
  return (rules ?? []).flatMap((rule): FormulaCondition[] => {
    const { id, ranges, predicate } = rule;
    const expression = workbookConditionalCellFormula(rule);
    if (expression !== undefined) return [{ id, ranges, formula: expression }];
    const formulas = workbookConditionalThresholdFormulas(predicate);
    if (!formulas.length) return [];
    const { sheetId, startRow, startColumn } = ranges[0]!;
    // Numeric thresholds evaluate once at the first authored region, even when many cells use the scale.
    const origin = { sheetId, startRow, endRow: startRow, startColumn, endColumn: startColumn };
    return formulas.map(formula => ({ id: thresholdKey(id, formula), formula, ranges: [origin], scalar: true }));
  });
}

/** @param injector - Headless projection services. @param unitId - Native workbook identity.
 * @param projectNames - Same scope mapping as authored formulas. @returns Retained registrations and match locations. */
export function bindUniverConditionalPreviews(injector: Injector, unitId: string, projectNames: (sheetId: string, formula: string) => string) {
  const formulas = injector.get(RegisterOtherFormulaService);
  const lexer = injector.get(LexerTreeBuilder);
  const registrations = new Map<string, Map<string, PreviewRegistration>>();
  const resolved = new Map<string, WorkbookConditionalPreviewMatches>();

  /** @param sheetId - Worksheet owner. @param rule - Current formula and regions. @param key - Native registration identity.
   * @returns A dependency registration mapped from its evaluation anchor to grid offsets. */
  function register(sheetId: string, rule: FormulaCondition, key: string): PreviewRegistration {
    const source = rule.ranges[0]!;
    const positions = rule.ranges.map(({ startRow, endRow, startColumn, endColumn }) => ({ startRow, endRow, startColumn, endColumn }));
    if (rule.scalar) {
      const anchor = formatWorkbookColumn(source.startColumn) + (source.startRow + 1);
      const positioned = projectPositionFunctions(projectNames(sheetId, rule.formula), anchor);
      const id = formulas.registerFormulaWithRange(unitId, sheetId, positioned, positions, undefined, OtherFormulaBizType.CONDITIONAL_FORMATTING, rule.id);
      return { id, key, rows: 0, columns: 0, synthetic: false };
    }
    positions.sort((left, right) => left.startRow - right.startRow || left.startColumn - right.startColumn);
    const first = positions[0]!;
    const lastRow = Math.max(...positions.map(range => range.endRow)), anchorColumn = source.startColumn;
    // The bottom anchor keeps native dependency offsets outside authored row positions.
    // The engine resolves references against worksheet limits after applying each target's offset.
    const projected = projectNames(sheetId, rule.formula);
    const translated = lexer.moveFormulaRefOffset(projected, 0, lastRow - source.startRow);
    const anchor = formatWorkbookColumn(anchorColumn) + (lastRow + 1);
    const positioned = projectPositionFunctions(translated, anchor);
    const id = formulas.registerFormulaWithRange(unitId, sheetId, positioned, evaluationRanges(positions, lastRow, anchorColumn),
      undefined, OtherFormulaBizType.CONDITIONAL_FORMATTING, rule.id);
    return { id, key, rows: lastRow - first.startRow, columns: anchorColumn - first.startColumn,
      synthetic: !positions.some(range => range.endRow === lastRow && anchorColumn >= range.startColumn && anchorColumn <= range.endColumn) };
  }

  /** @param changes - Formula conditions by affected sheet, in authored range order.
   * @returns The new registrations that still need calculation. */
  function replace(changes: Iterable<readonly [string, readonly FormulaCondition[]]>): IDirtyUnitOtherFormulaMap | undefined {
    const dirty: Record<string, Record<string, boolean>> = Object.create(null);
    for (const [sheetId, rules] of changes) {
      const previous = registrations.get(sheetId);
      const next = new Map<string, PreviewRegistration>();
      const kept = new Set<string>();
      for (const rule of rules) {
        const key = JSON.stringify([rule.formula, rule.ranges]);
        const current = previous?.get(rule.id);
        if (current?.key === key) {
          next.set(rule.id, current);
          kept.add(current.id);
          continue;
        }
        const registration = register(sheetId, rule, key);
        next.set(rule.id, registration);
        (dirty[sheetId] ??= Object.create(null))[registration.id] = true;
      }
      const removed = [...previous?.values() ?? []].map(rule => rule.id).filter(id => !kept.has(id));
      if (removed.length) formulas.deleteFormula(unitId, sheetId, removed);
      for (const id of removed) resolved.delete(id);
      if (next.size) registrations.set(sheetId, next);
      else registrations.delete(sheetId);
    }
    return Object.keys(dirty).length ? { [unitId]: dirty } : undefined;
  }

  return {
    /** @param sheets - Canonical rules at open. @param appearance - Retained source rules for read-only sheets.
     * @returns Native registrations awaiting their first solve. */
    initialize(sheets: readonly WorkbookWorksheetPresentation[], appearance: WorkbookAppearance | undefined): IDirtyUnitOtherFormulaMap | undefined {
      return replace(sheets.map(({ id, conditionalFormats }) => {
        const source = appearance?.sheets.get(id)?.conditionalPreviews;
        return [id, source ? source.flatMap(rule => rule.kind === "formula" ? [rule]
          : rule.kind === "format" ? authoredConditions([rule.format]) : []) : authoredConditions(conditionalFormats)];
      }));
    },
    /** @param changes - Committed rule definitions at the candidate revision. @returns New or redrawn expressions to solve. */
    update(changes: readonly WorkbookConditionalFormatChange[]): IDirtyUnitOtherFormulaMap | undefined {
      return replace(changes.map(({ sheetId, after }) => [sheetId, authoredConditions(after)]));
    },
    /** @returns All active formula registrations, to refresh from manually retained cell values. */
    dirty: () => registrations.size ? { [unitId]: formulas.getFormulaDirtyMap(unitId) } : undefined,
    /** Clears derived match locations after another pass over the workbook's input values. */
    invalidate() { resolved.clear(); },
    /** @param sheetId - Source worksheet. @param ruleId - Owning rule. @param formula - Authored threshold.
     * @returns A finite scalar or null for an expression that cannot provide a threshold. */
    threshold(sheetId: string, ruleId: string, formula: string): number | null | undefined {
      const registration = registrations.get(sheetId)?.get(thresholdKey(ruleId, formula));
      if (!registration) return;
      const result = formulas.getFormulaValueSync(unitId, sheetId, registration.id);
      if (result?.status !== FormulaResultStatus.SUCCESS) return;
      const value = result.result?.[0]?.[0];
      const cell = value?.[0]?.[0];
      return value?.length === 1 && value[0]?.length === 1 && cell?.t === CellValueType.NUMBER
        && typeof cell.v === "number" && Number.isFinite(cell.v) ? cell.v : null;
    },
    /** @param sheetId - Source worksheet. @param ruleId - Source rule. @returns Sparse true matches in relative coordinates. */
    read(sheetId: string, ruleId: string): WorkbookConditionalPreviewMatches | undefined {
      const registration = registrations.get(sheetId)?.get(ruleId);
      if (!registration) return;
      const { id, rows, columns: offset, synthetic } = registration;
      const existing = resolved.get(id);
      if (existing) return existing;
      const result = formulas.getFormulaValueSync(unitId, sheetId, id);
      if (result?.status !== FormulaResultStatus.SUCCESS) return noMatches;
      const cells: Record<number, Record<number, true>> = {};
      const matrix = result.result ?? {};
      for (const row of Object.keys(matrix)) {
        const columns = matrix[Number(row)]!;
        for (const column of Object.keys(columns)) {
          if (synthetic && row === "0" && column === "0") continue;
          if (matches(columns[Number(column)]?.[0]?.[0])) (cells[Number(row) + rows] ??= {})[Number(column) + offset] = true;
        }
      }
      for (const columns of Object.values(cells)) Object.freeze(columns);
      const published = Object.freeze(cells);
      resolved.set(id, published);
      return published;
    }
  };
}
