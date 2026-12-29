/** Product-owned visibility decision for a workspace notice. */
export interface EditorNoticeSource {
  /** Reads the latest decision without exposing the underlying entitlement. */
  readonly read: () => Promise<boolean>;
  /** Invalidates a pending read and returns the subscription disposer. */
  readonly subscribe: (refresh: () => void) => () => void;
}

/** Localized fit mode or percentage offered by a zoom control. */
export interface EditorZoomChoice {
  /** Stable host mode or decimal percentage. */
  readonly value: string;
  /** Text displayed in the menu. */
  readonly label: string;
}

/** Current viewport state and supported fit modes. */
export interface EditorZoomMenu {
  /** Host-selected mode or manual percentage. */
  readonly value: string;
  /** Effective zoom, including the result of fitting. */
  readonly percent: number;
  /** Host modes in product order. */
  readonly modes: readonly EditorZoomChoice[];
  /** Show only the resolved percentage for the selected fit mode. */
  readonly compact?: boolean | undefined;
  /** Insert the resolved percentage in sorted order even when fitting. */
  readonly includeEffective?: boolean | undefined;
}

/** A portable contribution to the active toolbar. Stable values identify commands across renderers. */
export interface EditorToolbarContribution {
  /** Restrict to a product tab, such as home or insert. Omit to contribute on every tab. */
  readonly tab?: string;
  /** Remove matching entries including children of grouped controls. */
  readonly hide?: readonly string[];
  /** Replace existing entries in place and append new entries in declaration order. */
  readonly items?: readonly import("@quirekit/ui/shared").QuireKitToolbarEntry[];
}

/** Actions receive the live product session. The editor retains responsibility for its history. */
export interface EditorToolbarPlugin<Engine> extends EditorToolbarContribution {
  /** Handlers for contributed items, menu leaves or overridden built-in commands. */
  readonly commands?: Readonly<Record<string, (engine: Engine) => unknown>>;
  /** Allow this plugin's commands in a read-only host, for example a preview or download. */
  readonly readOnly?: boolean;
}

/** Office workspace identities, shared by native shells. */
export type OfficeProduct = keyof typeof import("./products").officeTabs;
