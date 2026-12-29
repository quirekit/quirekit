import { computed, shallowRef, watch, type Ref } from "vue";

import { outlinePresentation, outlineReadingLine } from "../../outline/rails";
import type { MdOutlinePosition } from "../../types";

/**
 * Chooses the outline presentation from the editor's own width and tracks sticky toolbar geometry. With room the
 * outline is a pinned panel the reader can collapse to its toggle; without room the toggle opens a popover.
 * @param root - Editor root, whose width (not the window's) decides the rail.
 * @param toolbar - Sticky toolbar, if fixed toolbar chrome is shown.
 * @param enabled - Whether the host asked for an outline in a wide document layout.
 * @param comments - Whether the comment rail also takes width beside the document.
 * @param position - Preferred logical side.
 * @returns Presentation mode, whether pinning fits, the reader's collapse choice, toolbar height and the reading line.
 */
export function useOutlineLayout(root: Ref<HTMLElement | null>, toolbar: Ref<HTMLElement | null>, enabled: () => boolean, comments: () => boolean, position: () => MdOutlinePosition) {
  const width = shallowRef(0), toolbarHeight = shallowRef(0), collapsed = shallowRef(false);
  // The comment rail pins content below the toolbar too, so its height matters without an outline.
  watch([root, toolbar, () => enabled() || comments()] as const, ([element, bar, on], _previous, cleanup) => {
    const Observer = element?.ownerDocument.defaultView?.ResizeObserver;
    if (!element || !on || !Observer) return;
    const observer = new Observer(() => {
      width.value = element.getBoundingClientRect().width;
      toolbarHeight.value = bar?.getBoundingClientRect().height ?? 0;
    });
    observer.observe(element); if (bar) observer.observe(bar);
    cleanup(() => observer.disconnect());
  }, { immediate: true });
  const presentation = computed(() => outlinePresentation(width.value, comments(), enabled(), collapsed.value, position()));
  const pinnable = computed(() => presentation.value.pinnable), mode = computed(() => presentation.value.mode);
  /** @returns Client y below the sticky toolbar, or below the editor top without one. */
  function readingLine(): number {
    return outlineReadingLine(root.value, toolbar.value);
  }
  return { mode, pinnable, presentation, collapsed, toolbarHeight, readingLine };
}
