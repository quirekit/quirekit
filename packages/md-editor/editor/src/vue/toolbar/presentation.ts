import { shallowRef, watch, type Ref } from "vue";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { MOBILE_PRESENTATION_QUERY } from "../../presentation/mobile/query";

export { editorInput } from "../../workspace/view";

/**
 * Observe the touch presentation once per mounted source owner; a narrow desktop window keeps the desktop toolbar.
 * @param editor - Reactive native editor owner, including iframe documents.
 * @param narrow - Optional shared breakpoint state, created before native initialization.
 * @returns Whether the compact toolbar should be presented.
 */
export function useNarrowToolbar(editor: () => MsfeEditor | null | undefined, narrow = shallowRef(false)): Ref<boolean> {
  watch(editor, (owner, _previous, cleanup) => {
    const query = owner?.element.ownerDocument.defaultView?.matchMedia(MOBILE_PRESENTATION_QUERY);
    /** Apply only breakpoint changes; input transactions never reread width. */
    function update(): void { narrow.value = !!query?.matches; }
    update();
    query?.addEventListener("change", update);
    cleanup(() => query?.removeEventListener("change", update));
  }, { immediate: true });
  return narrow;
}

export { sameToolbarItems, compactToolbarItems } from "../../workspace/toolbar";
export { selectionToolbarItems, withSelectionActions, selectionActionOf, readMdSelection } from "../../workspace/selection/actions";
