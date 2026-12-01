import { ref, watch, type Ref } from "vue";
import type { MindMapEditor, MindMapPointerMode } from "@quirekit/mind-map-simple";

/** Per-browser preference; the canvas behaves the same way next time this browser opens a map. */
const POINTER_MODE_KEY = "quirekit-mind-editor-pointer-mode";

/** @returns The remembered drag mode, panning when nothing valid is stored. */
function readPointerMode(): MindMapPointerMode {
  try { return localStorage.getItem(POINTER_MODE_KEY) === "select" ? "select" : "pan"; } catch { return "pan"; }
}

/**
 * Presentation state of the main toolbar that is not part of the document: what dragging empty canvas
 * does. Buttons keep their text at every width; the toolbar moves what does not fit into its overflow.
 * @param editor - Current editor lifetime; receives the drag mode whenever either changes.
 * @returns Toolbar element ref and the drag mode.
 */
export function useMindEditorToolbarPresentation(editor: Readonly<Ref<MindMapEditor | undefined>>) {
  const toolbar = ref<HTMLElement>(), pointerMode = ref<MindMapPointerMode>(readPointerMode());
  watch([editor, pointerMode], ([instance, mode]) => {
    instance?.setPointerMode(mode);
    try { localStorage.setItem(POINTER_MODE_KEY, mode); } catch { /* Unavailable storage keeps the choice for this page only. */ }
  }, { immediate: true });
  return { toolbar, pointerMode };
}
