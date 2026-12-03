import { v4 as uuidv4 } from "uuid";
import { workbookValidationDefinitionForRange, workbookValidationUsesRelativeFormula } from "../../../data/validation/evaluation/formula";
import { mapWorkbookValidationRangeSource, rebaseWorkbookValidationRangeSource } from "../../../data/validation/reference";
import type { WorkbookValidationDefinition, WorkbookValidationRule } from "../../../data/validation/types";
import type { WorkbookDefinedName } from "../../../formula/names/types";
import { rebaseWorkbookFormula } from "../../../formula/predicate";
import { WorkbookError } from "../../../model/error";
import { workbookRangeContains, workbookRangesOverlap } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { mapWorkbookConditionalFormulas, workbookConditionalUsesRelativeFormula } from "../../../presentation/conditional/formulas";
import type { WorkbookConditionalFormat } from "../../../presentation/conditional/types";
import type { WorkbookDimensionSpan, WorkbookWorksheetDimensions } from "../../../presentation/dimensions/types";
import { mapWorkbookAddress, mapWorkbookRange } from "../../../structure/map";
import { workbookRangeAxisSpan } from "../../../structure/move";
import type { WorkbookDraftSource } from "../../types";
import { workbookAxisCopyAddress, workbookAxisCopyIntersection, workbookAxisCopyRange } from "./plan";
import type { WorkbookAxisCopyPlan } from "./types";

/** @param plan - Source and destination in their respective coordinate spaces. @param sourceMerges - Merges meeting the source selection.
 * @param targetMerges - Existing merges meeting the insertion tail. @param workbook - Existing dynamic arrays.
 * @returns Copied complete merge rectangles. */
export function workbookAxisCopiedMerges(plan: WorkbookAxisCopyPlan, sourceMerges: readonly WorkbookRange[],
  targetMerges: readonly WorkbookRange[], workbook: Pick<WorkbookDraftSource, "formulaSpills">): WorkbookRange[] {
  const { index, axis, sheetId } = plan.splice;
  /** @param range - Original range on the destination sheet. @returns Whether the new gap cuts through its cells. */
  function cuts(range: WorkbookRange): boolean {
    if (range.sheetId !== sheetId) return false;
    const { first, last } = workbookRangeAxisSpan(range, axis);
    return first < index && index <= last;
  }
  if (sourceMerges.some(range => !workbookRangeContains(plan.source, range)) || targetMerges.some(cuts)) {
    throw new WorkbookError("command-unavailable", "复制或插入会切开合并区域，请调整行列范围。");
  }
  if (workbook.formulaSpills().some(({ range }) => cuts(range) || workbookRangesOverlap(range, plan.source) && !workbookRangeContains(plan.source, range))) {
    throw new WorkbookError("command-unavailable", "请复制完整的动态数组，并避开数组内部的插入位置。");
  }
  return sourceMerges.map(range => workbookAxisCopyRange(range, plan));
}

/** @param plan - Copied positions and final insertion. @param dimensions - Source's authored size and visibility overrides.
 * @returns Detached dimension records in the new gap. */
export function workbookAxisCopiedDimensions(plan: WorkbookAxisCopyPlan, dimensions: WorkbookWorksheetDimensions): WorkbookDimensionSpan[] {
  const { axis, index } = plan.splice;
  const { first, last } = workbookRangeAxisSpan(plan.source, axis);
  const delta = index - first;
  return (axis === "row" ? dimensions.rows : dimensions.columns).flatMap(span => span.first <= last && span.last >= first
    ? [{ ...span, first: Math.max(span.first, first) + delta, last: Math.min(span.last, last) + delta }] : []);
}

/** @param range - Copied source coverage. @param plan - Pending structural copy.
 * @returns Source parts with a uniform delta between the live cells and their copies. */
function relativeParts(range: WorkbookRange, plan: WorkbookAxisCopyPlan): WorkbookRange[] {
  const { axis, sheetId, index } = plan.splice;
  if (range.sheetId !== sheetId) return [range];
  const { first, last } = workbookRangeAxisSpan(range, axis);
  if (index <= first || index > last) return [range];
  return axis === "row" ? [{ ...range, endRow: index - 1 }, { ...range, startRow: index }]
    : [{ ...range, endColumn: index - 1 }, { ...range, startColumn: index }];
}

/** @param plan - Source rectangle and target splice. @param workbook - Workbook's structural and relative formula ports.
 * @param ownerName - Formula's original sheet name. @param editedName - Destination sheet name.
 * @returns Formula translator for rule origins captured before the splice. */
export function workbookAxisCopyRuleFormula(plan: WorkbookAxisCopyPlan, workbook: Pick<WorkbookDraftSource, "rewriteAxisReferences" | "translate">,
  ownerName: string, editedName: string) {
  /** @param formula - Formula at its original source origin. @param origin - Original cell anchoring this relative rule. @returns Copied predicate. */
  return (formula: string, origin: WorkbookAddress) => {
    const current = mapWorkbookAddress(origin, plan.splice)!;
    const target = workbookAxisCopyAddress(origin, plan);
    const rewritten = workbook.rewriteAxisReferences({ formula, ownerName, editedName, splice: plan.splice });
    return workbook.translate(rewritten, target.row - current.row, target.column - current.column);
  };
}

type CopyRuleFormula = ReturnType<typeof workbookAxisCopyRuleFormula>;

/** @param plan - Source and target ranges. @param rules - Validation coverage at the original positions.
 * @param translate - Formula translation accounting for the insertion. @param names - Available worksheet and workbook names.
 * @returns Detached validation rules for the new band. */
export function workbookAxisCopiedValidations(plan: WorkbookAxisCopyPlan, rules: readonly WorkbookValidationRule[],
  translate: CopyRuleFormula, names: readonly WorkbookDefinedName[]): WorkbookValidationRule[] {
  return rules.flatMap(rule => {
    const intersection = workbookAxisCopyIntersection(rule.range, plan);
    if (!intersection) return [];
    const parts = workbookValidationUsesRelativeFormula(rule.definition) ? relativeParts(intersection, plan) : [intersection];
    return parts.map(part => {
      let definition = workbookValidationDefinitionForRange(rule, part);
      if (definition.type === "custom") definition = { ...definition, formula: translate(definition.formula,
        { sheetId: part.sheetId, row: part.startRow, column: part.startColumn }) };
      if (definition.type === "list") definition = copyListSource(definition, part, plan, names);
      return { range: workbookAxisCopyRange(part, plan), definition };
    });
  });
}

/** @param definition - Dropdown expressed at the copied portion's origin. @param part - Copied portion of the rule.
 * @param plan - Source and destination sheets at copy time. @param names - Current name catalog.
 * @returns Dropdown source mapped through the insertion and any relative copy. */
function copyListSource(definition: Extract<WorkbookValidationDefinition, { type: "list" }>, part: WorkbookRange, plan: WorkbookAxisCopyPlan,
  names: readonly WorkbookDefinedName[]): WorkbookValidationDefinition {
  const source = definition.source;
  const owner = plan.source.sheetId;
  if (source.kind === "range") {
    const sheetId = source.sheetId ?? owner;
    const mapped = mapWorkbookValidationRangeSource(source, owner, range => mapWorkbookRange(range, plan.splice));
    if (mapped.kind !== "range") return { ...definition, source: mapped };
    if (!mapped.relative) return { ...definition, source: { ...mapped, ...(sheetId !== plan.destination.sheetId && { sheetId }) } };
    const origin = { sheetId: owner, row: part.startRow, column: part.startColumn };
    const current = mapWorkbookAddress(origin, plan.splice)!, copied = workbookAxisCopyAddress(origin, plan);
    return { ...definition, source: rebaseWorkbookValidationRangeSource(mapped, copied.row - current.row, copied.column - current.column) };
  }
  if (source.kind === "name" && !source.scopeSheetId && owner !== plan.destination.sheetId
    && names.some(name => name.scopeSheetId === owner && name.name.toUpperCase() === source.name.toUpperCase())) {
    return { ...definition, source: { ...source, scopeSheetId: owner } };
  }
  return definition;
}

/** @param plan - Whole copied band. @param rules - Source rules in actual precedence order.
 * @param translate - Formula translation accounting for the insertion. @returns Copied rules inside the new band. */
export function workbookAxisCopiedConditional(plan: WorkbookAxisCopyPlan, rules: readonly WorkbookConditionalFormat[],
  translate: CopyRuleFormula): WorkbookConditionalFormat[] {
  return rules.flatMap(rule => {
    const ranges = rule.ranges.flatMap(range => workbookAxisCopyIntersection(range, plan) ?? []);
    if (!ranges.length) return [];
    const predicate = rule.predicate;
    if (!workbookConditionalUsesRelativeFormula(predicate)) {
      const first = ranges[0]!;
      const copied = mapWorkbookConditionalFormulas(predicate, formula =>
        translate(formula, { sheetId: first.sheetId, row: first.startRow, column: first.startColumn }));
      return [{ ...rule, id: uuidv4(), ranges: ranges.map(range => workbookAxisCopyRange(range, plan)), predicate: copied }];
    }
    const { startRow, startColumn } = rule.ranges[0]!;
    return ranges.flatMap(range => relativeParts(range, plan).map(part => {
      const copied = mapWorkbookConditionalFormulas(predicate, formula => {
        const rebased = rebaseWorkbookFormula(formula, part.startRow - startRow, part.startColumn - startColumn);
        return translate(rebased, { sheetId: part.sheetId, row: part.startRow, column: part.startColumn });
      });
      return { ...rule, id: uuidv4(), ranges: [workbookAxisCopyRange(part, plan)], predicate: copied };
    }));
  });
}
