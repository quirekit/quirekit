import { formatWorkbookColumn, formatWorkbookDate, type WorkbookCandidate, type WorkbookCell, type WorkbookDefinedName,
  type WorkbookSession } from "@quirekit/workbook";
import { describeWorkbookHyperlink, presentWorkbookInput } from "../view";

/** @param input - Original or proposed cell input. @param numberFormat - Candidate's number format.
 * @param dateSystem - Workbook calendar epoch. @returns Review text for the input. */
function presentWorkbookReviewInput(input: WorkbookCell | null, numberFormat: string | undefined,
  dateSystem: WorkbookSession["dateSystem"] | undefined): string {
  if (dateSystem && numberFormat === "yyyy-mm-dd" && input?.kind === "value" && typeof input.value === "number") {
    const date = formatWorkbookDate(input.value, dateSystem);
    if (date) return date;
  }
  return presentWorkbookInput(input);
}

/** @param candidate - Prepared cell changes. @param sheetNames - Names before the edit.
 * @param updatedNames - Names after the edit. @param definitions - Names available before the operation.
 * @param dateSystem - Workbook calendar epoch. @returns Formatted cell samples for both sides of the review. */
export function presentWorkbookReviewCells(candidate: WorkbookCandidate, sheetNames: ReadonlyMap<string, string>,
  updatedNames: ReadonlyMap<string, string>, definitions: readonly WorkbookDefinedName[], dateSystem: WorkbookSession["dateSystem"] | undefined) {
  const priorDefinitions = new Map(definitions.map(name => [name.id, name]));
  const nextDefinitions = new Map(priorDefinitions);
  for (const { id, after } of candidate.definedNameChanges ?? []) {
    if (after) nextDefinitions.set(id, after);
    else nextDefinitions.delete(id);
  }
  return candidate.sample.map(({ address, before, after, format, hyperlink }) => {
    const sheet = updatedNames.get(address.sheetId) ?? address.sheetId;
    return {
      target: `${sheet}!${formatWorkbookColumn(address.column)}${address.row + 1}`,
      before: presentWorkbookReviewInput(before, format?.before?.numberFormat, dateSystem) + (hyperlink ? "  hyperlink " + describeWorkbookHyperlink(hyperlink.before, sheetNames, priorDefinitions) : "")
        + (format ? "  format " + JSON.stringify(format.before ?? {}) : ""),
      after: presentWorkbookReviewInput(after, format?.after?.numberFormat, dateSystem) + (hyperlink ? "  hyperlink " + describeWorkbookHyperlink(hyperlink.after, updatedNames, nextDefinitions) : "")
        + (format ? "  format " + JSON.stringify(format.after ?? {}) : "")
    };
  });
}
