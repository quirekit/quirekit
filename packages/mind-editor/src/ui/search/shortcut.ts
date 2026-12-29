import { resolveEditorUISearchShortcut, type EditorUISearchShortcut } from "@quirekit/editor-ui/controls";

/**
 * @param event - Key press inside the workspace. @param composing - Whether the canvas is committing a composition.
 * @returns Find, replace or navigation intent; none while an input method is composing.
 */
export function mindSearchShortcut(event: KeyboardEvent, composing: boolean): EditorUISearchShortcut | null {
  if (composing || event.isComposing || event.keyCode === 229) return null;
  return resolveEditorUISearchShortcut(event, /Mac|iPhone|iPad/u.test(event.view?.navigator.platform ?? ""));
}
