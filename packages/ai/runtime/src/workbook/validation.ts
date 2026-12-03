import { formatWorkbookColumn, formatWorkbookValidationReference, type WorkbookValidationChange,
  type WorkbookValidationError, type WorkbookValidationRule } from "@quirekit/workbook";
import type { QuireDocumentPreview } from "../document-sdk/types";
import { presentWorkbookRange } from "./view";

/** @param rule - Committed worksheet validation. @returns A1 target and native rule parameters. */
export function presentWorkbookValidation(rule: WorkbookValidationRule) {
  return { ...presentWorkbookRange(rule.range), definition: rule.definition };
}

/** @param changes - Prepared worksheet rules. @returns Bounded additions and removals including their affected ranges. */
export function presentWorkbookValidationChanges(changes?: readonly WorkbookValidationChange[]) {
  const added: ReturnType<typeof presentWorkbookValidation>[] = [], removed: ReturnType<typeof presentWorkbookValidation>[] = [];
  let addedCount = 0, removedCount = 0;
  for (const { before, after } of changes ?? []) {
    const originals = new Set(before.map(value => JSON.stringify(value)));
    const next = new Set(after.map(value => JSON.stringify(value)));
    for (const rule of before) {
      if (next.has(JSON.stringify(rule))) continue;
      removedCount++;
      if (removed.length < 20) removed.push(presentWorkbookValidation(rule));
    }
    for (const rule of after) {
      if (originals.has(JSON.stringify(rule))) continue;
      addedCount++;
      if (added.length < 20) added.push(presentWorkbookValidation(rule));
    }
  }
  return { added, addedCount, removed, removedCount };
}

/** @param rule - Rule in the candidate review. @param sheetNames - Worksheet labels at the resulting revision.
 * @returns The validation change with a bounded formula or list-source description. */
export function describeWorkbookValidationRule(rule: ReturnType<typeof presentWorkbookValidation>, sheetNames: ReadonlyMap<string, string>): string {
  const { sheetId, range, definition } = rule;
  const destination = `Set ${definition.type} validation in "${sheetNames.get(sheetId) ?? sheetId}" ${range}`;
  if (definition.type === "custom") {
    const formula = definition.formula.length > 240 ? definition.formula.slice(0, 240) + "…" : definition.formula;
    return destination + " using " + formula + ".";
  }
  if (definition.type !== "list") return destination + ".";
  const { source, multiple, optionColors } = definition;
  const detail = source.kind === "options" ? `${source.values.length} literal options` : source.kind === "broken" ? "#REF!"
    : formatWorkbookValidationReference(source, id => sheetNames.get(id) ?? id);
  const behavior = [source.kind === "range" && source.relative && "relative references",
    multiple && "multiple selections", optionColors && "colored labels"].filter(Boolean).join(" and ");
  return `${destination} using ${detail}${behavior ? " with " + behavior : ""}.`;
}

/** @param preview - Original candidate review. @param warning - Actual warning from staged calculation.
 * @param names - Sheet names at the prepared revision. @returns A separate decision for invalid inputs. */
export function presentWorkbookValidationWarning(
  preview: QuireDocumentPreview, warning: WorkbookValidationError, names: ReadonlyMap<string, string>
): QuireDocumentPreview {
  const warnings = warning.issues.map(({ address, level, title, message }) => ({
    target: `${names.get(address.sheetId) ?? address.sheetId}!${formatWorkbookColumn(address.column)}${address.row + 1}`,
    level, title, message
  }));
  const text = warnings.map(({ target, title, message }) =>
    [target, title, message].filter(Boolean).join(" · "));
  return {
    ...preview, id: preview.id + ":validation",
    candidateDocument: { document: preview.candidateDocument, validationWarnings: warnings, validationWarningCount: warning.count },
    candidateText: [`${warning.count} proposed cells do not meet their validation rules. Apply these values anyway?`,
      ...text, preview.candidateText].join("\n")
  };
}
