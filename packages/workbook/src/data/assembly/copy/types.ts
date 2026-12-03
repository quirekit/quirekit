import type { WorkbookAddress } from "../../../model/types";
import type { WorkbookAxisDimension, WorkbookDimensionAxis } from "../../../presentation/dimensions/types";
import type { WorkbookHyperlink } from "../../../presentation/hyperlink/types";
import type { WorkbookRasterAsset } from "../../../presentation/image/types";

/** Additional read authority needed when building an independent sheet from a rectangle. */
export interface WorkbookTableCopySource {
  /** @param sheetId - Source worksheet. @param axis - Physical axis. @param index - Source position. @returns Its native size and visibility. */
  dimension(sheetId: string, axis: WorkbookDimensionAxis, index: number): WorkbookAxisDimension;
  /** @param address - Selected source cell. @returns Its explicit hyperlink, when present. */
  hyperlink(address: WorkbookAddress): WorkbookHyperlink | null;
  /** @param id - Image referenced by a selected cell. @returns Its detached workbook asset. */
  imageAsset(id: string): WorkbookRasterAsset | undefined;
}
