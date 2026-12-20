/** One noninteractive marker sample shared by editor list galleries. */
export interface EditorListPreviewLine {
  /** Resolved marker text. */
  readonly marker: string;
  /** Visual nesting level in the thumbnail. */
  readonly depth: number;
}
/** One installed preset presented without coupling UI to its document schema. */
export interface EditorListPresetItem {
  /** Canonical preset identity. */
  readonly value: string;
  /** Accessible localized name. */
  readonly label: string;
  /** Single-level or multilevel group. */
  readonly scope: string;
  /** Resolved thumbnail lines. */
  readonly lines: readonly EditorListPreviewLine[];
}
/** Localized scope tab. */
export interface EditorListPresetScope {
  /** Scope identity. */
  readonly value: string;
  /** Visible name. */
  readonly label: string;
}

/** Secondary action shown below the list preview grid. */
export interface EditorListAction {
  /** Stable intent, interpreted by the product. */
  readonly key: "none" | "custom" | "continue";
  /** Localized button text. */
  readonly label: string;
  /** Longer accessible name when the compact label is ambiguous. */
  readonly accessibleLabel?: string;
  /** Whether the current document target disallows this action. */
  readonly disabled?: boolean;
  /** Optional leading glyph for the ribbon presentation. */
  readonly icon?: string;
  /** Button emphasis. Defaults to soft. */
  readonly variant?: "soft" | "ghost";
}
