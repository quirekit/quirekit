import type { QuireKitMenuEntry } from "../../menu/types";
import type { QuireKitToolbarEntry } from "../types";

/** The control behind one menu row. */
export interface ToolbarMenuRoute {
  /** Control that owns the action, or the menu that owns the chosen row. */
  readonly item: QuireKitToolbarEntry;
  /** Group and control identities, as if the control were pressed in the row. */
  readonly path: readonly string[];
  /** Original row value, for a row of a nested menu. */
  readonly row?: string;
  /** Whether choosing the row opens the control's own panel. */
  readonly panel: boolean;
}

/** Toolbar controls presented as menu rows. */
export interface ToolbarMenuRows {
  /** Rows with values unique across every nested level. */
  readonly items: readonly QuireKitMenuEntry[];
  /** Controls by row value. */
  readonly routes: ReadonlyMap<string, ToolbarMenuRoute>;
}

/** How a level of controls becomes menu rows. */
export interface ToolbarMenuOptions {
  /** Identities of the enclosing groups. */
  readonly path?: readonly string[];
  /** Whether a choice leaves the menu open. */
  readonly keepOpen?: boolean;
  /** Whether the host draws panels for disclosures without a named renderer. */
  readonly hasContent?: boolean;
}

/** Entries of a `menu` toolbar, before the row is measured. */
export interface ToolbarMorePartition {
  /** Entries that belong to the row. */
  readonly row: readonly QuireKitToolbarEntry[];
  /** Entries that always sit in "more". */
  readonly fixed: readonly QuireKitToolbarEntry[];
}
