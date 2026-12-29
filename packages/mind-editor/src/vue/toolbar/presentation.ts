import { ref, watch, type Ref } from "vue";
import type { MindMapEditor, MindMapPointerMode } from "@quirekit/mind-map-simple";

import { readPointerMode, writePointerMode } from "../../ui/preferences";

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
    writePointerMode(mode);
  }, { immediate: true });
  return { toolbar, pointerMode };
}
