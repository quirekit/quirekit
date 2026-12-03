/** Whether a raster contains a table or lines of plain text. */
export type WorkbookScanMode = "table" | "text";

/** Original transcription of one visual cell, pending review. */
export interface WorkbookScanCell {
  /** Exact visible text, or null for blank or unreadable content. */
  readonly text: string | null;
  /** Whether the person reviewing the image needs to confirm this cell. */
  readonly uncertain: boolean;
}

/** One rectangular table or single-column transcript recognized from an image. */
export interface WorkbookScanPage {
  /** Visible column labels in image order. */
  readonly headers: readonly string[];
  /** Records in top-to-bottom order, excluding the header. */
  readonly rows: readonly (readonly WorkbookScanCell[])[];
}
