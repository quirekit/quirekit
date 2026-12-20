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
