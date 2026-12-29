import type { QuireKitToolbarEntry } from "../types";

/** One collapsible control: a top-level entry, or one child of a top-level group. */
export interface ToolbarCollapseSlot {
  /** Stable measurement key: the entry value, or `group/child` for grouped controls. */
  readonly key: string;
  /** Control or separator entry. */
  readonly entry: QuireKitToolbarEntry;
  /** Owning top-level group, when the control belongs to one. */
  readonly group?: QuireKitToolbarEntry | undefined;
}

/** Entries split between the row and the "more" panel. */
export interface ToolbarCollapseSplit {
  /** Controls kept in the row, in display order. */
  readonly shown: readonly ToolbarCollapseSlot[];
  /** Entries kept in the row; partially collapsed groups keep their leading children. */
  readonly visible: readonly QuireKitToolbarEntry[];
  /** Entries moved to the panel; a split group continues there under the same identity. */
  readonly collapsed: readonly QuireKitToolbarEntry[];
}

/** Inline edges of a rendered control in reading direction, in CSS pixels. */
export interface ToolbarSlotBox {
  /** Edge where the control starts. */
  readonly start: number;
  /** Edge where it ends. */
  readonly end: number;
}

/** Measured inline size of one control, in CSS pixels. */
export interface ToolbarSlotSize {
  /** Its own width. */
  readonly size: number;
  /** Gap or group edge between it and the control before it. */
  readonly lead: number;
}

/** Room a row has to fit into, in CSS pixels. */
export interface ToolbarCollapseSpace {
  /** Inline size of the content box. */
  readonly available: number;
  /** Inline size of the "more" control plus the gap before it. */
  readonly more: number;
  /** Whether "more" always shows because entries live there. */
  readonly resident: boolean;
}
