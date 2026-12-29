import { onBeforeUnmount, onMounted, watch, type Ref } from "vue";
import type { ClassicEditorRenderContext } from "@classic/types";
import type { ClassicEditorOutlineAnchor } from "./active-heading";
import { bindOutlineScrollFollow } from "./scroll-follow";

/**
 * Highlights the outline heading whose section crosses the reading line while the document scrolls.
 *
 * Work bound: scroll events only schedule one animation frame; each frame performs one binary
 * search over the sorted anchors, i.e. O(log n) `coordsAtPos` geometry queries. Heading moves
 * from edits resolve once edits pause. While the panel
 * is not rendered (a collapsed sidebar), scrolling only marks the highlight stale; it is
 * resolved once the panel has a size again.
 *
 * @param editor - Mounted editor whose view is scrolled.
 * @param anchors - Heading anchors sorted by document position.
 * @param activate - Receives the heading id that owns the reading line.
 * @param visible - Whether the outline panel host currently has a size.
 * @returns Pause hook for outline-initiated navigation.
 */
export function useClassicEditorOutlineScrollFollow(
  editor: Readonly<Ref<ClassicEditorRenderContext["editor"]>>,
  anchors: Readonly<Ref<readonly ClassicEditorOutlineAnchor[]>>,
  activate: (id: string) => void,
  visible: Readonly<Ref<boolean>>
) {
  let follow: ReturnType<typeof bindOutlineScrollFollow> | undefined;
  onMounted(() => {
    follow = bindOutlineScrollFollow(() => editor.value, () => anchors.value, activate, () => visible.value);
  });
  watch(visible, shown => { if (shown) follow?.show(); }, { flush: "sync" });
  watch(anchors, () => follow?.anchorsChanged());
  onBeforeUnmount(() => follow?.destroy());
  return {
    /** Suspend scroll tracking during navigation. */
    pauseForNavigation(): void { follow?.pauseForNavigation(); }
  };
}
