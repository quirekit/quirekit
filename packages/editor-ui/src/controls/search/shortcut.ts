/** Page-level search action bound to a shortcut. */
export type EditorUISearchShortcut = "find" | "replace" | "next" | "previous";

/**
 * Maps one key press to a search action using platform conventions.
 *
 * macOS follows Cmd+F / Cmd+G / Cmd+Shift+G / Cmd+Shift+H; Ctrl+H stays with text fields
 * there because they use it to delete backward. Other platforms use Ctrl+F / Ctrl+G /
 * Ctrl+Shift+G / Ctrl+H and F3 / Shift+F3.
 *
 * @param event - Key press. @param mac - Whether the platform is macOS or iOS.
 * @returns Search action, or null for unrelated keys.
 */
export function resolveEditorUISearchShortcut(event: KeyboardEvent, mac: boolean): EditorUISearchShortcut | null {
  if (event.altKey) return null;
  const key = event.key.toLowerCase();
  if (!mac && key === "f3" && !event.ctrlKey && !event.metaKey) return event.shiftKey ? "previous" : "next";
  const primary = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  if (!primary) return null;
  if (key === "f" && !event.shiftKey) return "find";
  if (key === "g") return event.shiftKey ? "previous" : "next";
  if (key === "h" && event.shiftKey === mac) return "replace";
  return null;
}
