import type { QuireMountedTableChromeFragment } from "@quirekit/core";
import { ref, watch } from "vue";
import { bindEditorUITableResizeHover } from "../../../../controls/table/rail/hit/hover";

/**
 * Discovers document-edge resize handles independently of the caret's column.
 * @param fragment - Existing mounted View geometry in client coordinates.
 * @param workspace - Active table's scrolling workspace.
 * @param documentRoot - Optional authored-document surface for a non-Classic renderer.
 * @returns The one pointer-owned boundary, without adding selection decoration.
 */
export function useTableResizeHover(
  fragment: () => QuireMountedTableChromeFragment,
  workspace: () => HTMLElement,
  documentRoot?: () => HTMLElement | undefined
) {
  const boundaryId = ref<string | null>(null);
  watch(workspace, (element, _previous, onCleanup) => {
    const hover = bindEditorUITableResizeHover(element, () => documentRoot?.(), id => { boundaryId.value = id; });
    const stop = watch(fragment, hover.update, { immediate: true });
    onCleanup(() => { stop(); hover.destroy(); });
  }, { immediate: true });
  return boundaryId;
}
