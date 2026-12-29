import { isMindMapTextTarget } from "@quirekit/mind-map-simple";
import { formatQuireKitShortcut, type QuireKitMenuEntry, type QuireKitToolbarEntry } from "@quirekit/ui";

/**
 * Shows each shortcut with the viewer's own modifier key instead of the combined "Ctrl/⌘" catalog notation.
 * @param entries - Toolbar or menu entries whose tooltips, labels and shortcuts may name modifiers.
 * @returns The same entries with platform-specific key text, children included.
 */
export function platformShortcuts<T extends QuireKitToolbarEntry | QuireKitMenuEntry>(entries: readonly T[]): readonly T[] {
  return entries.map(entry => {
    const next = { ...entry } as Record<string, unknown>;
    for (const key of ["label", "tooltip", "disabledReason"]) if (typeof next[key] === "string") next[key] = formatQuireKitShortcut(next[key] as string);
    if (Array.isArray(next.shortcut)) next.shortcut = (next.shortcut as string[]).map(formatQuireKitShortcut);
    else if (typeof next.shortcut === "string") next.shortcut = formatQuireKitShortcut(next.shortcut);
    for (const key of ["items", "children"]) if (Array.isArray(next[key])) next[key] = platformShortcuts(next[key] as T[]);
    return next as T;
  });
}

/**
 * @param event - Native key captured before canvas-local routing.
 * @param composing - The workspace is committing a text composition.
 * @returns Pointer mode or outline intent, preserving native field and composition keyboard behavior.
 */
export function mindCanvasShortcut(event: KeyboardEvent, composing: boolean) {
  if (composing || event.isComposing || event.altKey || event.shiftKey) return;
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) return key === "f" && !isMindMapTextTarget(event.target) ? "find" : undefined;
  if (key !== "h" && key !== "v" || (event.target as Element).closest("[contenteditable],input,textarea")) return;
  return key === "h" ? "pan" : "select";
}
