import type { ClassicEditorText } from "@classic/types";

/** Static row facts for one clipboard operation. */
export interface ClipboardRow {
  /** Operation executed by the row. */
  readonly operation: ClassicEditorClipboardOperation;
  /** Localized label. */
  readonly label: ClassicEditorText;
  /** Icon id. */
  readonly icon: string;
  /** Keyboard alternative shown beside the label. */
  readonly shortcut: ClassicEditorText;
  /** Whether the operation changes the document. */
  readonly mutates: boolean;
  /** Whether the operation needs a non-empty selection. */
  readonly needsRange: boolean;
}

/** Clipboard operation offered by product menus. */
export type ClassicEditorClipboardOperation = "copy" | "cut" | "paste" | "paste-text";

/** MIME entries captured from one editor copy, in write order. */
export type ClassicEditorClipboardEntries = readonly (readonly [type: string, value: string])[];

/** Rich and plain text read from the system clipboard. */
export interface ClassicEditorClipboardContent {
  /** HTML payload when the clipboard exposed one. */
  readonly html: string | null;
  /** Plain text payload; empty when the clipboard held no text. */
  readonly text: string;
  /** Private slice payload from the web custom format, when the browser exposed it. */
  readonly internal: string | null;
}

/** Options for the Classic clipboard capability. */
export interface ClassicEditorClipboardOptions {
  /** Whether cut, copy and paste rows are contributed to the text context menu. */
  readonly contextMenu: boolean;
  /** Whether compact text selections offer the shared clipboard actions. */
  readonly selectionPopup: boolean;
  /** Whether Ctrl/⌘+Shift+V pastes text only. */
  readonly plainTextPasteShortcut: boolean;
}

/** The compact selection strip and its overflow share the same clipboard operations. */
export type ClipboardSelectionItem = Pick<ClipboardRow, "operation" | "label" | "icon"> & {
  /** Ordered host profile key. */
  readonly id: string;
  /** Position before host overrides. */
  readonly order: number;
} & ({readonly compact: "primary"} | {readonly placement: "overflow"});
