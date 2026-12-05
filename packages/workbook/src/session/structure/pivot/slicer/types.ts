import type { WorkbookPivotFieldChange } from "../../../../data/pivot/field-settings/types";
import type { WorkbookPivotTable } from "../../../../data/pivot/types";
import type { WorkbookRange } from "../../../../model/types";

/** Operations supplied by the current PivotTable draft. */
export interface WorkbookPivotSlicerDraftPort {
  /** @returns Every report in the current draft. */
  tables(): Iterable<WorkbookPivotTable>;
  /** @param id - Report identity. @returns The current table. */
  table(id: string): WorkbookPivotTable | undefined;
  /** @param table - Updated slicer metadata to install on the current report. */
  stage(table: WorkbookPivotTable): void;
  /** @param table - Connected report. @param change - Shared member selection.
   * @returns Whether the report changed. */
  filter(table: WorkbookPivotTable, change: WorkbookPivotFieldChange): boolean;
  /** @param ranges - Extra source, result and drawing permissions for the published revision. */
  authorize(ranges: WorkbookRange[]): void;
}
