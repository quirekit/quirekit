import type { WorkbookRange } from "../../model/types";

/** Reversible change to a worksheet's in-cell checkbox coverage. */
export interface WorkbookCheckboxChange {
  /** Worksheet whose controls changed. */
  readonly sheetId: string;
  /** Checkbox coverage at the basis revision. */
  readonly before: readonly WorkbookRange[];
  /** Checkbox coverage after the edit. */
  readonly after: readonly WorkbookRange[];
}
