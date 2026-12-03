import { workbookDefinedNameLookup } from "../../../formula/names/references";
import type { WorkbookDefinedName } from "../../../formula/names/types";
import { workbookSpillAnchor } from "../../../formula/results/spill";
import { WorkbookError } from "../../../model/error";
import { workbookRangeSize } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import type { WorkbookWorksheetIdentity } from "../../../structure/types";
import { workbookValidationReferenceRange, workbookValidationSourceLimit } from "../reference";
import type { WorkbookValidationReader, WorkbookValidationReference } from "../types";

/** @param names - Definitions at the same revision as the rule. @param directory - Active worksheet catalog.
 * @returns Workbook name lookup with explicit sheet identities rather than display names. */
export function createWorkbookValidationNameLookup(names: readonly WorkbookDefinedName[], directory: readonly WorkbookWorksheetIdentity[]) {
  const resolve = workbookDefinedNameLookup(names, directory);
  const labels = new Map(directory.map(({ id, name }) => [id, name]));
  /** @param source - Named validation reference. @param owner - Worksheet owning the rule. @returns Resolved definition. */
  return (source: Extract<WorkbookValidationReference, { kind: "name" }>, owner: string): WorkbookDefinedName | undefined => {
    const qualifier = source.scopeSheetId && labels.get(source.scopeSheetId);
    if (source.scopeSheetId && !qualifier) return;
    return resolve(source.name, owner, qualifier);
  };
}

/** @param result - Values at the revision being read. @param spillAt - Derived coverage at that revision.
 * @param directory - Current worksheet identities. @param names - Current name catalog.
 * @returns Source resolution shared by dropdowns and commit-time validation. */
export function createWorkbookValidationReader(result: WorkbookValidationReader["result"],
  spillAt: (address: WorkbookAddress) => WorkbookRange | undefined, directory: readonly WorkbookWorksheetIdentity[],
  names: readonly WorkbookDefinedName[]): WorkbookValidationReader {
  let lookup: ReturnType<typeof createWorkbookValidationNameLookup> | undefined;
  return {
    result,
    range(source, owner, requireReady) {
      const target = source.kind === "range"
        ? { kind: "range" as const, range: workbookValidationReferenceRange(source, owner), spill: source.spill }
        : (lookup ??= createWorkbookValidationNameLookup(names, directory))(source, owner)?.target;
      if (target?.kind !== "range") return;
      let range: WorkbookRange | undefined = target.range;
      if (source.kind === "range" && source.sheetId && !directory.some(sheet => sheet.id === source.sheetId)) return;
      if (target.spill) {
        const anchor = workbookSpillAnchor(range);
        range = spillAt(anchor);
        if (range?.startColumn !== anchor.column || range.startRow !== anchor.row) {
          const cell = result(anchor);
          if (requireReady && (cell.status === "pending" || cell.status === "unavailable")) {
            throw new WorkbookError("calculation-unavailable", "Calculate the dropdown source before validating this edit.");
          }
          return;
        }
      }
      if (range.startRow !== range.endRow && range.startColumn !== range.endColumn
        || workbookRangeSize(range) > workbookValidationSourceLimit) return;
      return range;
    }
  };
}
