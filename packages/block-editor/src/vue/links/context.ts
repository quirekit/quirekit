import type { Editor } from "@quirekit/core";
import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from "vue";
import type { EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/controls";
import { bindBlockLinkActivation, measureBlockLink, observeBlockLinkTarget } from "../../links/context";
import { restoreBlockEditorFocus } from "../../ui/focus";
import { useBlockLinkScope } from "./state";

/**
 * @param editor - Canonical document session.
 * @param root - Mounted content host.
 * @param surface - Currently mounted link card/form.
 * @param narrow - Compact layout with modal dismissal.
 * @returns Shared task state, retained geometry and explicit dismissal.
 */
export function useBlockLinkContext(editor: Editor, root: HTMLElement, surface: Ref<HTMLElement | undefined>, narrow: Readonly<Ref<boolean>>) {
  const scope = useBlockLinkScope(editor);
  const anchor = shallowRef<EditorUIAnchoredOverlayAnchor | null>(null);
  /** @returns Client geometry for a new target or a layout resize. */
  const measure = () => measureBlockLink(editor, scope.target.value);
  /** @param focus - Whether the explicit dismissal returns to document input. */
  function close(focus = false): void { scope.close(); if (focus) restoreBlockEditorFocus(editor); }
  watch([scope.target, narrow], ([target, modal], _previous, cleanup) => {
    anchor.value = target && !modal ? measure() : null;
    if (target) cleanup(observeBlockLinkTarget(editor, root, target, modal ? undefined : () => surface.value, close));
  }, { flush: "sync" });
  let release: (() => void) | undefined;
  onMounted(() => { release = bindBlockLinkActivation(editor, root, scope.open); });
  onBeforeUnmount(() => { release?.(); close(); });
  return { ...scope, anchor, measure, close };
}
