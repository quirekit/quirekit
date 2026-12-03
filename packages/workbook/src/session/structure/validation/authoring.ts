import { workbookValidationDefinitionForRange } from "../../../data/validation/evaluation/formula";
import { matchingWorkbookValidationRules } from "../../../data/validation/lookup";
import { copyWorkbookValidationDefinition } from "../../../data/validation/model";
import { validateWorkbookValidationSourceRange, workbookValidationReferenceRange } from "../../../data/validation/reference";
import { createWorkbookValidationNameLookup } from "../../../data/validation/evaluation/resolve";
import type { WorkbookValidationDefinition, WorkbookValidationRule } from "../../../data/validation/types";
import type { WorkbookDefinedName } from "../../../formula/names/types";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange, workbookRangeContains, workbookRangeSize } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookWorksheetIdentity } from "../../../structure/types";

/** @param definition - Settings to author at the command's origin, or null to clear a rule.
 * @param sheetId - Target sheet. @param names - Defined names in the draft. @param sheets - Sheets in the draft.
 * @returns Canonical settings that can be used on this sheet. */
export function prepareWorkbookValidationDefinition(definition: WorkbookValidationDefinition | null, sheetId: string,
  names: readonly WorkbookDefinedName[], sheets: () => readonly WorkbookWorksheetIdentity[]): WorkbookValidationDefinition | null {
  const next = definition && copyWorkbookValidationDefinition(definition, sheetId);
  if (next?.type !== "list") return next;
  const { source } = next;
  if (source.kind === "range" && source.sheetId && !sheets().some(sheet => sheet.id === source.sheetId)) {
    throw new WorkbookError("unknown-sheet", "Choose a dropdown source in this workbook.");
  }
  if (source.kind === "range" && source.relative) {
    validateWorkbookValidationSourceRange(workbookValidationReferenceRange(source, sheetId));
  }
  if (source.kind === "name") {
    const named = createWorkbookValidationNameLookup(names, sheets())(source, sheetId)?.target;
    if (named?.kind !== "range") throw new WorkbookError("invalid-input", "Choose a defined name that refers to a worksheet range.");
    validateWorkbookValidationSourceRange(named.range);
  }
  return next;
}

/** @param rules - Current sheet rules, including earlier edits in the draft. @param anchor - Cell with the reference settings.
 * @param definition - Replacement at the anchor, or null to clear. @param scopes - Every affected rectangle for authorization.
 * @returns Next validation rules for the worksheet. */
export function replaceMatchingWorkbookValidationRules(rules: readonly WorkbookValidationRule[], anchor: WorkbookRange,
  definition: WorkbookValidationDefinition | null, scopes: WorkbookRange[]): readonly WorkbookValidationRule[] {
  if (workbookRangeSize(anchor) !== 1) throw new WorkbookError("invalid-input", "Choose one cell with a rule to update all matching rules.");
  const reference = rules.find(rule => workbookRangeContains(rule.range, anchor));
  if (!reference) throw new WorkbookError("invalid-input", "The target cell has no validation rule to match.");
  const matching = matchingWorkbookValidationRules(reference, rules);
  const matched = new Set(matching);
  const next = rules.flatMap(rule => {
    if (!matched.has(rule)) return [rule];
    if (!definition) return [];
    const replacement = workbookValidationDefinitionForRange({ range: anchor, definition }, rule.range);
    if (replacement.type === "list" && replacement.source.kind === "broken") {
      throw new WorkbookError("invalid-input", `The new dropdown source is outside the worksheet when applied to ${formatWorkbookRange(rule.range)}.`);
    }
    return [{ range: rule.range, definition: replacement }];
  });
  for (const { range } of matching) scopes.push(range);
  return next;
}
