import { workbookRangesOverlap } from "../../model/range";
import type { WorkbookRange, WorkbookPresentationMetadata, WorkbookSnapshot } from "../../model/types";
import { copyWorkbookConditionalFormats } from "./model";
import type { WorkbookConditionalFormat, WorkbookConditionalFormatChange } from "./types";

const empty: readonly WorkbookConditionalFormat[] = Object.freeze([]);

/** @param snapshot - Initial worksheet metadata. @returns Committed conditional rule storage. */
export function createWorkbookConditionalStore(snapshot: WorkbookSnapshot) {
  const sheets = new Map(snapshot.sheets.flatMap(({ id, conditionalFormats }) => conditionalFormats?.length
    ? [[id, copyWorkbookConditionalFormats(id, conditionalFormats)] as const] : []));
  return {
    /** @param sheetId - Workbook worksheet. @param target - Optional intersection. @returns Matching committed rules, in precedence order. */
    list(sheetId: string, target?: WorkbookRange): readonly WorkbookConditionalFormat[] {
      const rules = sheets.get(sheetId) ?? empty;
      return target ? Object.freeze(rules.filter(rule => rule.ranges.some(range => workbookRangesOverlap(range, target)))) : rules;
    },
    /** @param changes - Already validated immutable rule lists. */
    publish(changes: readonly WorkbookConditionalFormatChange[]): void {
      for (const { sheetId, after } of changes) {
        if (after.length) sheets.set(sheetId, after);
        else sheets.delete(sheetId);
      }
    },
    /** @param current - Canonical workbook checkpoint. @returns Checkpoint with authored rule metadata. */
    checkpoint<Checkpoint extends WorkbookPresentationMetadata>(current: Checkpoint): Checkpoint {
      return sheets.size ? { ...current, sheets: current.sheets.map(sheet => {
        const rules = sheets.get(sheet.id);
        return rules ? { ...sheet, conditionalFormats: rules } : sheet;
      }) } : current;
    }
  };
}
