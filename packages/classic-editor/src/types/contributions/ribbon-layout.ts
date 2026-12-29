import type { ClassicEditorBilingualText } from "../base";
import type { ClassicEditorContributionBase } from "./base";

/** One control placed under its own trigger, optionally reworded where it is a menu row. */
export interface ClassicRibbonControlPlacement<Id extends string = string> {
  /** Control identity. */
  readonly control: Id;
  /** Row label that reads on its own once the control leaves the toolbar row. */
  readonly label?: ClassicEditorBilingualText;
  /** Another registered icon, or null for none, where its usual one repeats a neighbour's. */
  readonly icon?: string | null;
}

/** Selected rows of an existing menu, shown in place. */
export interface ClassicRibbonRowsPlacement<Id extends string = string> {
  /** Menu that owns the rows and runs them. */
  readonly rows: Id;
  /** Row identities; rows inside its groups count as its own. */
  readonly of: readonly string[];
}

/** Rows of an existing menu behind their own submenu, without the owner's direct action. */
export interface ClassicRibbonSubmenuPlacement<Id extends string = string> {
  /** Menu that owns the rows and runs them. */
  readonly submenu: Id;
  /** One of its groups, whose label names the submenu; omitted, the submenu keeps the owner's label and all its rows. */
  readonly of?: string;
  /** Icon of a submenu named by a group, which has none of its own. */
  readonly icon?: string;
}

/** Anything a menu can hold. */
export type ClassicRibbonRowPlacement<Id extends string = string> =
  Id | ClassicRibbonControlPlacement<Id> | ClassicRibbonRowsPlacement<Id> | ClassicRibbonSubmenuPlacement<Id>;

/** Related rows of one menu. */
export interface ClassicRibbonSection<Id extends string = string> {
  /** Stable identity within the tab. */
  readonly id: string;
  /** Heading; omitted for the leading, unnamed rows. */
  readonly label?: ClassicEditorBilingualText;
  /** Rows in display order. */
  readonly items: readonly ClassicRibbonRowPlacement<Id>[];
}

/** One button gathering controls that share a purpose. */
export interface ClassicRibbonMenuPlacement<Id extends string = string> {
  /** Stable identity within the tab. */
  readonly menu: string;
  /** Visible name. */
  readonly label: ClassicEditorBilingualText;
  /** Registered icon. */
  readonly icon: string;
  /** Leave the menu open so several options can be changed. */
  readonly keepOpen?: boolean;
  /** Rows by purpose. */
  readonly sections: readonly ClassicRibbonSection<Id>[];
}

/** Neighbouring buttons between two separators. */
export interface ClassicRibbonRowGroup<Id extends string = string> {
  /** Stable identity within the tab. */
  readonly id: string;
  /** Accessible name of the group. */
  readonly label: ClassicEditorBilingualText;
  /** Buttons in display order. */
  readonly items: readonly (Id | ClassicRibbonControlPlacement<Id> | ClassicRibbonMenuPlacement<Id>)[];
}

/** Desktop order of one ribbon tab. A narrow screen keeps the order of the contributed groups. */
export interface ClassicRibbonLayout<Id extends string = string> {
  /** Buttons that show their own trigger, from the left. */
  readonly row: readonly ClassicRibbonRowGroup<Id>[];
  /** Entries of the "more" menu; empty for a tab without one. */
  readonly more: readonly ClassicRibbonSection<Id>[];
  /** Controls that never leave the row, however narrow it gets. */
  readonly pinned?: readonly Id[];
  /** Controls that leave a narrowing row before the others; the rest follow from the end of the row. */
  readonly collapseFirst?: readonly Id[];
  /** Controls and menu rows reached from somewhere else on the desktop. */
  readonly omit?: readonly string[];
  /** Controls the file menu offers; they stay in the row of an editor without one. */
  readonly fileMenu?: readonly string[];
}

/** What a host knows about the ribbon it arranges. */
export interface ClassicRibbonArrangement {
  /** Interface language. */
  readonly locale: "zh-CN" | "en";
  /** Whether the editor shows its file menu. */
  readonly fileMenu: boolean;
  /**
   * Names a host's control or menu row the way the layout does; omitted when they already agree.
   * @param value - Toolbar entry, contributed control or menu row.
   * @returns Its identity in the layout.
   */
  readonly identify?: ((value: string) => string) | undefined;
}

/** Desktop order contributed for a ribbon tab. */
export interface ClassicEditorRibbonLayoutContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "ribbon-layout";
  /** Tab the order applies to. */
  readonly tabId: string;
  /** Placement of the tab's controls. */
  readonly layout: ClassicRibbonLayout;
  /**
   * Names an entry the way the layout does; omitted when the layout already uses entry values.
   * @param value - Toolbar entry, contributed control or menu row.
   * @returns Its identity in the layout.
   */
  readonly identify?: ((value: string) => string) | undefined;
}
