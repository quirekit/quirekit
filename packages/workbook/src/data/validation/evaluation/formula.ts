import { rebaseWorkbookFormula } from "../../../formula/predicate";
import type { WorkbookRange } from "../../../model/types";
import { rebaseWorkbookValidationRangeSource } from "../reference";
import type { WorkbookValidationDefinition, WorkbookValidationRule } from "../types";

export { copyWorkbookLocalPredicate as copyWorkbookValidationFormula, rebaseWorkbookFormula as rebaseWorkbookValidationFormula }
  from "../../../formula/predicate";

/** @param definition - Validation settings. @returns Whether its expression follows the target origin. */
export function workbookValidationUsesRelativeFormula(definition: WorkbookValidationDefinition): boolean {
  return definition.type === "custom"
    || definition.type === "list" && definition.source.kind === "range" && definition.source.relative === true;
}

/** @param rule - Existing rule. @param range - New rule coverage and formula origin.
 * @returns Definition expressed at the given rectangle. */
export function workbookValidationDefinitionForRange(rule: WorkbookValidationRule, range: Pick<WorkbookRange, "startRow" | "startColumn">): WorkbookValidationDefinition {
  const { definition } = rule;
  const rows = range.startRow - rule.range.startRow, columns = range.startColumn - rule.range.startColumn;
  if (definition.type === "custom") {
    const formula = rebaseWorkbookFormula(definition.formula, rows, columns);
    return formula === definition.formula ? definition : { ...definition, formula };
  }
  if (definition.type !== "list" || definition.source.kind !== "range") return definition;
  const source = rebaseWorkbookValidationRangeSource(definition.source, rows, columns);
  return source === definition.source ? definition : { ...definition, source };
}
