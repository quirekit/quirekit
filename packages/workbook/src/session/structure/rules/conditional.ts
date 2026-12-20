import { v4 as uuidv4 } from "uuid";
import type { WorkbookRange } from "../../../model/types";
import { mapWorkbookConditionalFormulas } from "../../../presentation/conditional/formulas";
import { maximumWorkbookConditionalFormats } from "../../../presentation/conditional/schema";
import type { WorkbookConditionalFormat } from "../../../presentation/conditional/types";
import type { createWorkbookRuleTransfer } from "./formulas";

/** @param rule - Highlight or visual scale in its original priority position.
 * @param movement - Relocation of formula inputs. @param scopes - Affected areas for write authorization.
 * @returns The original rule, its replacement or adjacent pieces preserving precedence. */
export function transferWorkbookConditionalRule(rule: WorkbookConditionalFormat,
  movement: ReturnType<typeof createWorkbookRuleTransfer>, scopes: WorkbookRange[]) {
  const { predicate, ranges } = rule;
  const expression = predicate.kind === "formula" ? predicate.formula
    : predicate.kind === "text" && predicate.operand.kind === "formula" ? predicate.operand.formula : undefined;
  if (expression !== undefined) {
    const parts = movement.project(expression, ranges, maximumWorkbookConditionalFormats);
    if (!parts) return rule;
    scopes.push(...ranges);
    return parts.map(({ ranges, formula }, index) => ({ ...rule, id: index ? uuidv4() : rule.id, ranges,
      predicate: mapWorkbookConditionalFormulas(predicate, () => formula) }));
  }
  // Visual thresholds are shared across all cells in a rule and must keep one common scale.
  const next = mapWorkbookConditionalFormulas(predicate, formula => movement.rewrite(formula, ranges[0]!.sheetId));
  if (next === predicate) return rule;
  scopes.push(...ranges);
  return { ...rule, predicate: next };
}
