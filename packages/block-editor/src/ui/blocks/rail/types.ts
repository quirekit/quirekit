/** Current gutter geometry, measured without modifying document content. */
export interface BlockRailGeometry {
  /** Open child actions inside a single bottom sheet in narrow editors. */
  readonly narrow?: boolean;
  /** A grip alone fits in the available margin. */
  readonly compact?: boolean;
  /** Handle's right edge in client CSS pixels. */
  readonly x: number;
  /** First-line or atomic-block control center in client CSS pixels. */
  readonly y: number;
  /** Unique mounted heading control ID, used by the chrome-owned hover rule. */
  readonly disclosure?: string;
  /** Original content edge for traversing controls reserved by a table or column. */
  readonly contentEdge?: number;
}

/** Transient chrome and frozen action target for the current editor. */
export interface BlockRailState {
  /** Exact projected occurrence. */
  hover: import("@quirekit/editor-ui").EditorBlockOccurrence | null;
  /** Current handle position in client pixels. */
  anchor: BlockRailGeometry | null;
  /** Action source fixed on press. */
  target: import("../types").BlockActionTarget | null;
  /** Active task. */
  menu: "insert" | "block" | null;
  /** Drag projection and drop indicator. */
  preview: import("@quirekit/editor-ui").EditorBlockDragPreview | null;
  /** Detached visual tree during drag only. */
  snapshot: import("../drag/types").BlockDragSnapshot | null;
}
