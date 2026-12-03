import { formatWorkbookNameTarget, type WorkbookDefinedName, type WorkbookDefinedNameChange } from "@quirekit/workbook";

/** @param entry - Canonical definition. @param sheetName - Resolves the workbook directory. @returns A named target for review and queries. */
export function presentWorkbookDefinedName(entry: WorkbookDefinedName, sheetName: (id: string) => string) {
  const { id, name, scopeSheetId, comment } = entry;
  return { id, name, scopeSheetId: scopeSheetId ?? null, scope: scopeSheetId ? sheetName(scopeSheetId) : "Workbook",
    refersTo: formatWorkbookNameTarget(entry.target, sheetName), ...(comment && { comment }) };
}

/** @param change - Exact before/after. @param sheetNames - Current worksheet names. @returns The meaningful edit in the approval card. */
export function describeWorkbookDefinedName({ before, after }: WorkbookDefinedNameChange, sheetNames: ReadonlyMap<string, string>): string {
  const entry = after ?? before!;
  const { name, scope, refersTo } = presentWorkbookDefinedName(entry, id => sheetNames.get(id) ?? id);
  const verb = !after ? "Remove" : !before ? "Define" : before.name !== after.name ? "Rename " + before.name + " to" : "Update";
  return verb + ' "' + name + '" (' + scope + ")" + (after ? " " + refersTo : "") + ".";
}
