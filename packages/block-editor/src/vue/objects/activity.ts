import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from "vue";
import type { EditorUIAnchoredOverlayAnchor } from "@quirekit/editor-ui/vue";
import type { RichContentSurface } from "../../rich-content/types";
import { bindBlockObjectActivity } from "../../ui/objects/activity";

/**
 * Owns hover/focus across one source and its teleported tools. Only the active object reads geometry.
 * @param surface - Retained source mount.
 * @param enabled - Whether any actions are available.
 * @param pinned - Keeps controls reachable while an embedded page owns input.
 * @returns Activity handlers and a client-space anchor for the shared overlay.
 */
export function useBlockObjectTools(surface: RichContentSurface, enabled: Ref<boolean>, pinned: Ref<boolean>) {
  const anchor = shallowRef<EditorUIAnchoredOverlayAnchor | null>(null), visible = shallowRef(false);
  let activity: ReturnType<typeof bindBlockObjectActivity> | undefined;
  watch([enabled, pinned], ([allowed, keep]) => activity?.configure(allowed, keep));
  onMounted(() => {
    activity = bindBlockObjectActivity(surface, next => {
      anchor.value = next;
      visible.value = !!next;
    }, enabled.value, pinned.value);
  });
  onBeforeUnmount(() => activity?.dispose());
  return {
    visible, anchor,
    /** @returns Current semantic target for an open overlay. */
    measure: () => activity?.measure() ?? null,
    /** @param inside - Pointer over the toolbar. */
    hover: (inside: boolean) => activity?.hover(inside),
    /** @param inside - Keyboard focus in the toolbar. */
    focus: (inside: boolean) => activity?.focus(inside),
    /** @param open - Child popup state. */
    popup: (open: boolean) => activity?.popup(open)
  };
}
