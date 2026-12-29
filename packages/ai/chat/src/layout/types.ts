/** Current range of the document-facing panel separator. */
export interface ChatResizeState {
  /** Minimum usable width in CSS pixels. */
  readonly min: number;
  /** Maximum width, zero when the host has its own splitter. */
  readonly max: number;
  /** Current panel width. */
  readonly now: number;
  /** A primary pointer owns the separator. */
  readonly dragging: boolean;
}
