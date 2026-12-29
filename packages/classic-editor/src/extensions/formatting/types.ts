/** Formatting commands need only the document session, even in a floating toolbar. */
export type ClassicFormattingCommand = Pick<import("../../types").ClassicEditorActionDefinition, "id" | "group" | "order"> & {
  /** Labels used for both button and menu entry. */
  label: import("../../types").ClassicEditorBilingualText;
  /** Registered formatting glyph. */
  icon: string;
  /** Run against the latest selection. */
  run: (context: { editor: import("@quirekit/core").QuireEditor }) => boolean;
  /** Whether the selection is writable and the command applies. */
  canExecute: (context: { editor: import("@quirekit/core").QuireEditor }) => boolean;
  /** Whether the mode is latched. */
  isActive?: (context: { editor: import("@quirekit/core").QuireEditor }) => boolean;
};

/** Shared wording and keyboard hints for each scope of Clear Formatting. */
export interface ClassicClearFormattingItem {
  /** Command bound to the current selection. */
  readonly action: ClassicFormattingCommand;
  /** Localized scope of the reset. */
  readonly label: import("../../types").ClassicEditorBilingualText;
  /** Shortcut, when the scope has one. */
  readonly shortcut?: import("../../types").ClassicEditorText | undefined;
}
