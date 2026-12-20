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
  /** Entries kept in the row; partially collapsed groups keep their leading children. */
  readonly visible: readonly QuireKitToolbarEntry[];
  /** Entries moved to the panel; a split group continues there under the same identity. */
  readonly collapsed: readonly QuireKitToolbarEntry[];
}
