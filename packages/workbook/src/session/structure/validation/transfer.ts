import { workbookValidationDefinitionForRange } from "../../../data/validation/evaluation/formula";
import { mapWorkbookValidationRangeSource } from "../../../data/validation/reference";
import { maximumWorkbookValidationRules } from "../../../data/validation/store";
import type { WorkbookValidationRule } from "../../../data/validation/types";
import type { WorkbookRange } from "../../../model/types";
import { mapWorkbookTransferredRange } from "../../../structure/transfer";
import { subtractWorkbookRuleCoverage, workbookMovedRuleCoverage } from "../rules/coverage";
import type { createWorkbookRuleTransfer } from "../rules/formulas";

/** @param rule - Stationary input constraint. @param movement - Reference relocation for a cut.
 * @param scopes - Affected validation areas to authorize. @returns Replacement rules only for changed inputs. */
export function transferWorkbookValidationRule(rule: WorkbookValidationRule, movement: ReturnType<typeof createWorkbookRuleTransfer>,
  scopes: WorkbookRange[]): readonly WorkbookValidationRule[] | undefined {
  const { range, definition } = rule;
  if (definition.type === "custom") {
    const parts = movement.project(definition.formula, [range], maximumWorkbookValidationRules);
    if (!parts) return;
    scopes.push(range);
    return parts.map(({ ranges, formula }) => ({ range: ranges[0]!, definition: { ...definition, formula } }));
  }
  if (definition.type !== "list" || definition.source.kind !== "range") return;
  const { source } = definition;
  const { from, to } = movement;
  if ((source.sheetId ?? range.sheetId) !== from.sheetId) return;

  // Canonical list sources without a relative marker use fixed coordinates even when written without dollar signs.
  const [first, second] = source.a1.split(":");
  const affected = source.relative ? workbookMovedRuleCoverage(range, range, from, first!, second) : range;
  if (!affected) return;
  const before = workbookValidationDefinitionForRange(rule, affected);
  if (before.type !== "list" || before.source.kind !== "range") return;
  const next = mapWorkbookValidationRangeSource(before.source, range.sheetId, r => mapWorkbookTransferredRange(r, from, to));
  if (next === before.source) return;
  scopes.push(affected);
  const rest = subtractWorkbookRuleCoverage(range, affected);
  return [{ range: affected, definition: { ...before, source: next } },
    ...rest.map(range => ({ range, definition: workbookValidationDefinitionForRange(rule, range) }))];
}
