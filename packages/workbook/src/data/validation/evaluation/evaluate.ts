import { sameWorkbookInputValue } from "../../../model/cell";
import type { WorkbookFormulaProbe } from "../../../formula/types";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookColumn } from "../../../model/range";
import type { WorkbookAddress, WorkbookCalculation, WorkbookCell, WorkbookCellChange, WorkbookValue } from "../../../model/types";
import { rebaseWorkbookValidationFormula } from "./formula";
import { workbookListSelections, workbookListValueKey } from "../list";
import { createWorkbookValidationOptionLookup } from "../options";
import { isWorkbookTextValidationType, matchesWorkbookTextValidation } from "../text";
import type { WorkbookValidationDefinition, WorkbookValidationIssue, WorkbookValidationReader, WorkbookValidationRule } from "../types";

/** Rejected or deferred edit with actionable data validation feedback. */
export class WorkbookValidationError extends WorkbookError {
  /** @param issues - Bounded report of invalid cells. @param count - Total invalid cells of this severity.
   * @param blocked - Whether any confirmation is insufficient for this edit. */
  constructor(readonly issues: readonly WorkbookValidationIssue[], readonly count: number, blocked: boolean) {
    const { address, message } = issues[0]!;
    const a1 = formatWorkbookColumn(address.column) + (address.row + 1);
    super(blocked ? "validation-blocked" : "validation-warning", `${a1} does not meet its data validation rule.${message ? " " + message : ""}`);
    this.name = "WorkbookValidationError";
  }
}

type Comparison = Extract<WorkbookValidationDefinition, { readonly operator: string }>;

/** @param value - Valid numeric operand. @param definition - Rule parameters. @returns Comparison outcome. */
function compare(value: number, { operator, first, second }: Comparison): boolean {
  switch (operator) {
    case "between": return value >= first && value <= second!;
    case "notBetween": return value < first || value > second!;
    case "equal": return value === first;
    case "notEqual": return value !== first;
    case "lessThan": return value < first;
    case "lessThanOrEqual": return value <= first;
    case "greaterThan": return value > first;
    case "greaterThanOrEqual": return value >= first;
  }
}

/** @param definition - Applicable rule parameters. @param value - Computed value.
 * @param lastDate - Last date serial accepted by the workbook's date system.
 * @param options - Set of canonical list values, evaluated once for the same source. @returns Whether the input is valid. */
function matches(definition: WorkbookValidationDefinition, value: WorkbookValue | null, lastDate: number, options?: ReadonlySet<WorkbookValue>): boolean {
  if (definition.type === "any") return true;
  if (value === null || value === "") return definition.allowBlank === true || (definition.type === "textLength" && compare(0, definition));
  if (definition.type === "list") {
    if (definition.multiple) {
      const labels = workbookListSelections(value, true).map(label => label.toUpperCase());
      return new Set(labels).size === labels.length && labels.every(label => options?.has(label) === true);
    }
    const key = workbookListValueKey(definition.source.kind === "options" ? String(value) : value);
    return options?.has(key) === true;
  }
  if (definition.type === "textLength") return compare(String(value).length, definition);
  if (isWorkbookTextValidationType(definition.type)) return matchesWorkbookTextValidation(definition.type, value);
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (definition.type === "progress") return value >= 0 && value <= 1;
  if (definition.type === "whole" && !Number.isInteger(value)) return false;
  if (definition.type === "time" && (value < 0 || value >= 1)) return false;
  if (definition.type === "date" && (value < 0 || value >= lastDate + 1)) return false;
  return "operator" in definition && compare(value, definition);
}

/** @param changes - Sparse patch at the proposed coordinates. @param ruleAt - Validation index at that revision.
 * @param reader - Proposed cell results and reference resolution. @param allowWarnings - Caller confirmed advisory inputs.
 * @param dateSystem - Native epoch for dates. @param testFormulas - The same proposal's temporary predicate runner.
 * @returns Asynchronous completion only when there are formula predicates to check.
 * @throws WorkbookValidationError if the edit requires correction or confirmation. */
export function assertWorkbookValidation(
  changes: readonly WorkbookCellChange[], ruleAt: (address: WorkbookAddress) => WorkbookValidationRule | null,
  reader: WorkbookValidationReader, allowWarnings: boolean, dateSystem: "1900" | "1904", testFormulas?: WorkbookCalculation["testFormulas"]
): void | Promise<void> {
  const blocked: WorkbookValidationIssue[] = [], warnings: WorkbookValidationIssue[] = [];
  const probes: (WorkbookFormulaProbe & { alert: NonNullable<WorkbookValidationDefinition["alert"]> })[] = [];
  let blockedCount = 0, warningCount = 0;
  const lastDate = dateSystem === "1904" ? 2_957_003 : 2_958_465;
  const listOptions = createWorkbookValidationOptionLookup(reader);
  /** @param address - Rejected or advisory cell. @param alert - Its published validation message. */
  function report(address: WorkbookAddress, { level, title, message }: NonNullable<WorkbookValidationDefinition["alert"]>): void {
    const collect = level === "stop" ? blocked : warnings;
    if (level === "stop") blockedCount++;
    else warningCount++;
    if (collect.length < 20) collect.push({ address, level, title, message });
  }
  /** Stops publication with the same priority and diagnostics for all rule types. */
  function rejectInvalid(): void {
    if (blockedCount) throw new WorkbookValidationError(Object.freeze(blocked), blockedCount, true);
    if (warningCount) throw new WorkbookValidationError(Object.freeze(warnings), warningCount, false);
  }
  for (const { address, before, after } of changes) {
    if (sameWorkbookInputValue(before, after)) continue;
    const rule = ruleAt(address);
    const alert = rule?.definition.alert;
    if (!rule || !alert || alert.enabled === false || rule.definition.type === "any" || (allowWarnings && alert.level !== "stop")) continue;
    if (rule.definition.type === "image" && imageEntryAllowed(rule.definition.allowBlank, after)) continue;
    const result = rule.definition.type === "image" ? null : reader.result(address);
    if (result?.status === "pending" || result?.status === "unavailable") {
      throw new WorkbookError("calculation-unavailable", "Calculate the edited formula before validating this input.");
    }
    const blankAllowed = rule.definition.allowBlank && result?.status === "value" && (result.value === null || result.value === "");
    if (rule.definition.type === "custom") {
      if (!blankAllowed) probes.push({ address, alert, formula: rebaseWorkbookValidationFormula(rule.definition.formula,
        address.row - rule.range.startRow, address.column - rule.range.startColumn) });
      continue;
    }
    if (rule.definition.type === "list" && blankAllowed) continue;
    const options = listOptions(rule, address);
    if (result?.status === "value" && matches(rule.definition, result.value, lastDate, options)) continue;
    report(address, alert);
  }
  if (!probes.length) return rejectInvalid();
  if (!testFormulas) throw new WorkbookError("calculation-unavailable", "This workbook's calculation engine cannot check custom validation formulas.");
  return testFormulas(probes).then(results => {
    if (results.length !== probes.length) throw new WorkbookError("calculation-failed", "The calculation engine did not return all validation results.");
    for (const [index, { address, alert }] of probes.entries()) if (!results[index]) report(address, alert);
    rejectInvalid();
  });
}

/** @param allowBlank - Whether the rule permits an empty cell. @param input - Actual authored value.
 * @returns Whether a picture input or deliberately cleared cell satisfies the image rule. */
function imageEntryAllowed(allowBlank: boolean | undefined, input: WorkbookCell | null): boolean {
  return input?.kind === "image" || (input === null && allowBlank === true);
}
