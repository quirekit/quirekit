import type { ComputedRef, ShallowRef } from "vue";
import type { QuireKitToolbarEntry } from "../../../components/toolbar/types";

/** Reactive inputs of the collapse layout. */
export interface ToolbarCollapseOptions {
  /** Toolbar root that owns the available inline size. */
  readonly root: Readonly<ShallowRef<HTMLElement | null>>;
  /** Whether trailing entries collapse into the "more" panel. */
  readonly enabled: () => boolean;
  /** Configured top-level entries. */
  readonly items: () => readonly QuireKitToolbarEntry[];
  /** Whether "more" stays in the row even when every entry fits. */
  readonly fixed?: () => boolean;
  /** Retain the current split until the operation surface has physically exited. */
  readonly paused?: () => boolean;
  /** Density/version whose change invalidates cached advances, never pressed or editor state. */
  readonly metrics?: () => unknown;
}

/** Visible row entries and the trailing entries moved into the "more" panel. */
export interface ToolbarCollapseBindings {
  /** Entries rendered in the row. */
  readonly visible: ComputedRef<readonly QuireKitToolbarEntry[]>;
  /** Entries rendered in the "more" panel; empty while everything fits. */
  readonly collapsed: ComputedRef<readonly QuireKitToolbarEntry[]>;
}
