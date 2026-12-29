import type { ClipboardRow, ClipboardSelectionItem } from "./types";
import { formatQuireKitShortcut } from "@quirekit/ui";

export const classicClipboardRows: readonly ClipboardRow[] = [
  { operation: "cut", label: { "zh-CN": "剪切", en: "Cut" }, icon: "scissors", shortcut: formatQuireKitShortcut("Ctrl/⌘+X"), mutates: true, needsRange: true },
  { operation: "copy", label: { "zh-CN": "复制", en: "Copy" }, icon: "copy", shortcut: formatQuireKitShortcut("Ctrl/⌘+C"), mutates: false, needsRange: true },
  { operation: "paste", label: { "zh-CN": "粘贴（保留源格式）", en: "Paste (keep source formatting)" }, icon: "clipboardPaste", shortcut: formatQuireKitShortcut("Ctrl/⌘+V"), mutates: true, needsRange: false },
  { operation: "paste-text", label: { "zh-CN": "粘贴（只保留文本）", en: "Paste (keep text only)" }, icon: "pasteText", shortcut: formatQuireKitShortcut("Ctrl/⌘+Shift+V"), mutates: true, needsRange: false }
];

/** @param editor - Document owning the selection. @param row - Clipboard policy. @returns Whether the action may run. */
export function canRunClassicClipboard(editor: import("@quirekit/core").QuireEditor, row: ClipboardRow): boolean {
  return (!row.mutates || editor.isEditable) && (!row.needsRange || !editor.state.pm.selection.empty);
}

/** Compact toolbar order and labels, independent of the context menu order and shortcuts. */
export const classicClipboardSelection: readonly ClipboardSelectionItem[] = (["copy", "cut", "paste", "paste-text"] as const).map((operation, order) => {
  const row = classicClipboardRows.find(item => item.operation === operation)!;
  return {
    operation, order, id: `selection.clipboard.${operation}`, icon: row.icon,
    label: operation === "paste" ? { "zh-CN": "粘贴", en: "Paste" } : row.label,
    ...(operation === "paste-text" ? { placement: "overflow" as const } : { compact: "primary" as const })
  };
});
