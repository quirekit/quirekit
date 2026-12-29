import { watch, type Ref } from "vue";
import { bindMobileTask } from "../../workspace/selection/task";
import type { EditorState } from "@quirekit/cm-state";
import type { MsfeEditor } from "@quirekit/msfe-core";

/**
 * Reveals an already mounted caret only when its active task would cover it.
 * @param editor - Current source and native scrolling owner.
 * @param state - Existing accepted selection, without reading document content.
 * @param surface - Public physical task content; null releases all geometry work.
 * @param root - Explicit product instance for temporary document-tail space.
 * @param fixed - Only document layout admits page-wide bottom obstruction.
 */
export function useMobileTaskContext(editor: Readonly<Ref<MsfeEditor>>, state: Readonly<Ref<EditorState>>, surface: Readonly<Ref<HTMLElement | null>>, root: Readonly<Ref<HTMLElement | null>>, fixed: Readonly<Ref<boolean>>): void {
  watch([editor, surface, root, fixed], ([owner, shell, element, documentLayout], _previous, cleanup) => {
    const task = bindMobileTask(owner, shell, element, documentLayout);
    if (!task) return;
    const stop = watch(() => state.value.selection, task.schedule);
    cleanup(() => { stop(); task.dispose(); });
  }, { immediate: true, flush: "post" });
}
