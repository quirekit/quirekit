import { BooleanNumber, BorderStyleTypes, CellValueType, ICommandService, type ICellData, type Injector, type IObjectMatrixPrimitiveType } from "@univerjs/core";
import { SetFormulaCalculationResultMutation, type ISetFormulaCalculationResultMutation } from "@univerjs/engine-formula";
import {
  CFNumberOperator, CFRuleType, CFSubRuleType, CFValueType, ConditionalFormattingFormulaService, ConditionalFormattingRuleModel, type IConditionFormattingRule
} from "@univerjs/sheets-conditional-formatting";
import { formatWorkbookRange, sameWorkbookValidations, workbookConditionalCellFormula, workbookProgressColor, workbookProgressRules,
  type WorkbookAppearance, type WorkbookConditionalFormat, type WorkbookConditionalFormulaPreview, type WorkbookConditionalPreviewMatches, type WorkbookConditionalPreviewRule,
  type WorkbookProgressValidationRule, type WorkbookRevisionEvent, type WorkbookSession, type WorkbookWorksheetPresentation } from "@quirekit/workbook";
import { gridStyle } from "./styles";

/** @param format - One committed rule. @returns Native rule with the same precedence and logical rectangles. */
function gridConditionalFormat(format: WorkbookConditionalFormat): IConditionFormattingRule | undefined {
  const { id, predicate, ranges, style, stopIfTrue } = format;
  if (predicate.kind === "dataBar" || predicate.kind === "colorScale" || predicate.kind === "iconSet") return;
  const shape = {
    cfId: id, stopIfTrue,
    ranges: ranges.map(({ startRow, endRow, startColumn, endColumn }) => ({ startRow, endRow, startColumn, endColumn }))
  };
  const appearance = { type: CFRuleType.highlightCell as const, style: gridStyle(style) };
  switch (predicate.kind) {
    case "formula":
    case "text":
      return { ...shape, rule: { ...appearance, subType: CFSubRuleType.formula, value: workbookConditionalCellFormula(format)! } };
    case "duplicate":
    case "unique":
      return { ...shape, rule: { ...appearance,
        subType: predicate.kind === "duplicate" ? CFSubRuleType.duplicateValues : CFSubRuleType.uniqueValues } };
    case "number": {
      const operator = CFNumberOperator[predicate.operator];
      return operator === CFNumberOperator.between || operator === CFNumberOperator.notBetween
        ? { ...shape, rule: { ...appearance, subType: CFSubRuleType.number, operator, value: [predicate.first, predicate.second!] } }
        : { ...shape, rule: { ...appearance, subType: CFSubRuleType.number, operator, value: predicate.first } };
    }
    case "rank":
      return { ...shape, rule: { ...appearance, subType: CFSubRuleType.rank,
        isBottom: predicate.bottom, isPercent: predicate.percent, value: predicate.count } };
    case "average": {
      const operator = predicate.below
        ? predicate.inclusive ? CFNumberOperator.lessThanOrEqual : CFNumberOperator.lessThan
        : predicate.inclusive ? CFNumberOperator.greaterThanOrEqual : CFNumberOperator.greaterThan;
      return { ...shape, rule: { ...appearance, subType: CFSubRuleType.average, operator } };
    }
    default:
      throw new Error("Unsupported worksheet conditional format.");
  }
}

/** @param progress - Canonical progress region. @returns A fixed-threshold data bar with no range statistics. */
function gridProgressFormat({ range, definition }: WorkbookProgressValidationRule): IConditionFormattingRule {
  const { startRow, endRow, startColumn, endColumn } = range;
  const color = definition.color ?? workbookProgressColor;
  return { cfId: "progress/" + formatWorkbookRange(range), ranges: [{ startRow, endRow, startColumn, endColumn }], stopIfTrue: false,
    rule: { type: CFRuleType.dataBar, isShowValue: true, config: { isGradient: false, positiveColor: color, nativeColor: color,
      min: { type: CFValueType.num, value: 0 }, max: { type: CFValueType.num, value: 1 } } } };
}

/** @param source - Retained rule. @returns Native render rule at the same worksheet coordinates. */
function gridPreviewRule(source: WorkbookConditionalPreviewRule): IConditionFormattingRule | undefined {
  if (source.kind === "format") return gridConditionalFormat(source.format);
  const shape = {
    cfId: source.id, stopIfTrue: source.stopIfTrue,
    ranges: source.ranges.map(({ startRow, endRow, startColumn, endColumn }) => ({ startRow, endRow, startColumn, endColumn }))
  };
  if (source.kind === "dataBar") {
    return { ...shape, rule: { type: CFRuleType.dataBar, isShowValue: source.showValue,
      config: { min: { type: CFValueType.num, value: source.minimum }, max: { type: CFValueType.num, value: source.maximum },
        positiveColor: source.color, nativeColor: source.color, isGradient: source.gradient } } };
  }
  const style = gridStyle(source.style);
  const keys = { top: "t", right: "r", bottom: "b", left: "l" } as const;
  for (const side of source.clearBorders ?? []) {
    (style.bd ??= {})[keys[side]] = { s: BorderStyleTypes.NONE, cl: { rgb: "#000000" } };
  }
  return { ...shape, rule: { type: CFRuleType.highlightCell, subType: CFSubRuleType.formula, value: source.formula, style } };
}

type FormulaRule = Pick<WorkbookConditionalFormulaPreview, "id" | "formula">;

/** @param before - Matches already painted by the native grid. @param after - Current matches from the workbook.
 * @returns Changed values, including false entries for previously matched cells. */
function diffGridMatches(before: WorkbookConditionalPreviewMatches | undefined, after: WorkbookConditionalPreviewMatches) {
  const patch: IObjectMatrixPrimitiveType<ICellData[][]> = {};
  for (const [row, columns] of Object.entries(before ?? {})) {
    for (const column of Object.keys(columns)) {
      if (!after[Number(row)]?.[Number(column)]) {
        (patch[Number(row)] ??= {})[Number(column)] = [[{ v: BooleanNumber.FALSE, t: CellValueType.BOOLEAN }]];
      }
    }
  }
  for (const [row, columns] of Object.entries(after)) {
    for (const column of Object.keys(columns)) {
      if (!before?.[Number(row)]?.[Number(column)]) {
        (patch[Number(row)] ??= {})[Number(column)] = [[{ v: BooleanNumber.TRUE, t: CellValueType.BOOLEAN }]];
      }
    }
  }
  return patch;
}

/** @param injector - Mounted grid services. @param unitId - Browser workbook.
 * @param conditions - Native formula rules and their sheet IDs. @param published - Last delivered matches for each registration.
 * @param matches - Authoritative match index at the committed revision. */
function publishGridPreviewMatches(injector: Injector, unitId: string,
  conditions: ReadonlyMap<string, readonly FormulaRule[]>, published: Map<string, WorkbookConditionalPreviewMatches>,
  matches: WorkbookSession["conditionalPreviewMatches"]): void {
  if (!conditions.size) return;
  const formulas = injector.get(ConditionalFormattingFormulaService);
  const sheets: NonNullable<ISetFormulaCalculationResultMutation["unitOtherData"][string]> = {};
  for (const [sheetId, rules] of conditions) {
    const native = formulas.getSubUnitFormulaMap(unitId, sheetId);
    for (const rule of rules) {
      const id = native?.getValue(formulas.createCFormulaId(rule.id, rule.formula), ["id"])?.formulaId;
      if (!id) continue;
      const matching = matches(sheetId, rule.id), before = published.get(id);
      if (!matching || matching === before) continue;
      const delta = diffGridMatches(before, matching);
      if (!before || Object.keys(delta).length) (sheets[sheetId] ??= {})[id] = delta;
      published.set(id, matching);
    }
  }
  // The native result cache merges sparse patches. Include deletions as false values alongside new matches.
  if (Object.keys(sheets).length) injector.get(ICommandService).syncExecuteCommand(SetFormulaCalculationResultMutation.id,
    { unitData: {}, unitOtherData: { [unitId]: sheets } }, { onlyLocal: true });
}

/**
 * @param injector - Native render and formula services, owned by the mounted grid.
 * @param unitId - Browser workbook identity.
 * @param sheets - Initial published worksheet state.
 * @param appearance - Read-only preview information from the source file.
 * @param matches - Session's published formula matches.
 * @returns A projection subscriber for committed rule changes only.
 */
export function bindGridConditionalFormats(injector: Injector, unitId: string, sheets: readonly WorkbookWorksheetPresentation[], appearance: WorkbookAppearance | undefined,
  matches: WorkbookSession["conditionalPreviewMatches"]) {
  const model = injector.get(ConditionalFormattingRuleModel);
  const expressions = new Map<string, readonly FormulaRule[]>();
  const published = new Map<string, WorkbookConditionalPreviewMatches>();
  const formats = new Map(sheets.map(sheet => [sheet.id, sheet.conditionalFormats ?? []]));
  const progress = new Map(sheets.map(sheet => [sheet.id, workbookProgressRules(sheet.validations)]));

  /** @param sheetId - Rule owner. */
  function replace(sheetId: string): void {
    const source = appearance?.sheets.get(sheetId)?.conditionalPreviews;
    const conditions = (source ? source.map(gridPreviewRule) : (formats.get(sheetId) ?? []).map(gridConditionalFormat)).filter(rule => rule !== undefined);
    const rules = [...(progress.get(sheetId) ?? []).map(gridProgressFormat), ...conditions];
    const next = conditions.flatMap(({ cfId, rule }) => rule.type === CFRuleType.highlightCell && rule.subType === CFSubRuleType.formula
      ? [{ id: cfId, formula: rule.value }] : []);
    const previous = expressions.get(sheetId);
    if (previous || next.length) {
      const formulas = injector.get(ConditionalFormattingFormulaService);
      const native = formulas.getSubUnitFormulaMap(unitId, sheetId);
      for (const rule of previous ?? []) {
        const id = native?.getValue(formulas.createCFormulaId(rule.id, rule.formula), ["id"])?.formulaId;
        if (id) published.delete(id);
      }
    }
    if (next.length) expressions.set(sheetId, next);
    else expressions.delete(sheetId);
    // Insert from lowest priority because Univer adds each new rule at the top.
    for (const { cfId } of [...model.getSubunitRules(unitId, sheetId) ?? []]) model.deleteRule(unitId, sheetId, cfId);
    for (let index = rules.length - 1; index >= 0; index--) model.addRule(unitId, sheetId, rules[index]!);
  }
  for (const { id } of sheets) if (formats.get(id)?.length || progress.get(id)?.length || appearance?.sheets.get(id)?.conditionalPreviews?.length) replace(id);
  publishGridPreviewMatches(injector, unitId, expressions, published, matches);
  /** @param event - One published workbook revision. */
  return (event: WorkbookRevisionEvent): void => {
    const changed = new Set<string>();
    for (const { sheetId, after } of event.receipt.conditionalFormatChanges ?? []) {
      formats.set(sheetId, after);
      changed.add(sheetId);
    }
    for (const { sheetId, after } of event.receipt.validationChanges ?? []) {
      const regions = workbookProgressRules(after);
      if (sameWorkbookValidations(progress.get(sheetId), regions)) continue;
      progress.set(sheetId, regions);
      changed.add(sheetId);
    }
    for (const sheetId of changed) replace(sheetId);
    publishGridPreviewMatches(injector, unitId, expressions, published, matches);
  };
}
