import type { Editor, QuireMountedTableChromeModel } from "@quirekit/core";
import type { Node } from "@quirekit/pm";
import type { WordTableCellRangeOptions, WordTableMap } from "@quirekit/classic-table-model";

/** Immutable table target retained while a menu owns focus. */
export interface BlockTableTarget {
  /** Captured document; any mutation invalidates this menu. */
  readonly doc: Node;
  /** Absolute position before the table. */
  readonly tablePos: number;
  /** Canonical map shared with Classic. */
  readonly map: WordTableMap;
  /** Selected structural rectangle or current semantic cell. */
  readonly rect: WordTableCellRangeOptions;
}
/** Continuous-document table actions backed by canonical commands. */
export type BlockTableAction = "rowBefore" | "rowAfter" | "columnBefore" | "columnAfter" | "deleteRows" | "deleteColumns" | "deleteTable" | "merge" | "split" | "selectRow" | "selectColumn" | "selectTable" | "clear" | "clearFormat" | "alignTop" | "alignCenter" | "alignBottom" | "shadeBlue" | "shadeYellow" | "shadeNone";

/** A semantic range and the paired scroll-space and client-space projections. */
export interface BlockTableContext {
  /** Canonical selection or hover target. */
  readonly target: BlockTableTarget | null;
  /** Client rectangles for pointer interaction. */
  readonly model: QuireMountedTableChromeModel | null;
  /** Scroll-relative rectangles for rendering rails. */
  readonly scrollModel: QuireMountedTableChromeModel | null;
  /** Keep the contextual toolbar inside the scrollport when possible. */
  readonly placement: "top-start" | "bottom-start";
  /** Generation for revoking captured gestures. */
  readonly identity: number;
  /** Whether table tools own the current document selection. */
  readonly selectionOwned: boolean;
}

/** Table commands, feedback and the exact selection that owns the active popup. */
export interface BlockTableMenuState extends BlockTableContext {
  /** Remount popup controls when a selection changes outside a heading toggle. */
  readonly generation: number;
  /** Source key translated by the host. */
  readonly message: string;
  /** @param key - Header row or first column. @param value - New emphasis. */
  readonly heading: (key: import("../styles/types").BlockTableHeading, value: boolean) => void;
  /** @param value - Product command selected from the toolbar. */
  readonly execute: (value: string) => void;
}

/** Identical context for toolbar renderers and consumer plugins in either adapter. */
export interface BlockTableToolbarContext {
  /** Host editor owning commands and focus. */
  readonly editor: Editor;
  /** Exact table and cell selection. */
  readonly target: BlockTableTarget;
  /** Session language override. */
  readonly locale: string;
  /** Owned update that keeps the style popover open. */
  readonly heading: BlockTableMenuState["heading"];
}
