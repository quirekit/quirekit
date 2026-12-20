import { formatWorkbookColumn, formatWorkbookDate, type WorkbookCandidate, type WorkbookCell, type WorkbookDefinedName,
  type WorkbookSession } from "@quirekit/workbook";
import type { QuireAiWorkbookSdkOptions } from "../types";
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
 * @param dateSystem - Workbook calendar epoch. @param review - Host presentation for human approval.
 * @returns Formatted cell samples for both sides of the review. */
export function presentWorkbookReviewCells(candidate: WorkbookCandidate, sheetNames: ReadonlyMap<string, string>,
  updatedNames: ReadonlyMap<string, string>, definitions: readonly WorkbookDefinedName[], dateSystem: WorkbookSession["dateSystem"] | undefined,
  review: Pick<QuireAiWorkbookSdkOptions, "reviewCellFormat" | "reviewBlankCell">) {
  const priorDefinitions = new Map(definitions.map(name => [name.id, name]));
  const nextDefinitions = new Map(priorDefinitions);
  for (const { id, after } of candidate.definedNameChanges ?? []) {
    if (after) nextDefinitions.set(id, after);
    else nextDefinitions.delete(id);
  }
  return candidate.sample.map(({ address, before, after, format, hyperlink }) => {
    const sheet = updatedNames.get(address.sheetId) ?? address.sheetId;
    /** @param input - Cell before or after the edit. @param side - Style and link side of this cell.
     * @returns Display text independent of the underlying candidate and model view. */
    function describe(input: WorkbookCell | null, side: "before" | "after"): string {
      const value = input === null && review.reviewBlankCell ? review.reviewBlankCell
        : presentWorkbookReviewInput(input, format?.[side]?.numberFormat, dateSystem);
      const link = hyperlink && (side === "before" ? describeWorkbookHyperlink(hyperlink.before, sheetNames, priorDefinitions)
        : describeWorkbookHyperlink(hyperlink.after, updatedNames, nextDefinitions));
      let text = value + (hyperlink ? "  hyperlink " + link : "");
      if (format) {
        const label = review.reviewCellFormat?.(format[side], format[side === "before" ? "after" : "before"]);
        text += label ? " · " + label : "  format " + JSON.stringify(format[side] ?? {});
      }
      return text;
    }
    return {
      target: `${sheet}!${formatWorkbookColumn(address.column)}${address.row + 1}`,
      before: describe(before, "before"),
      after: describe(after, "after")
    };
  });
}
