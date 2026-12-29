import { ref, watch } from "vue";

import { readOutlineOpen, writeOutlineOpen } from "../../ui/preferences";

/**
 * Visibility of the outline panel, which stays beside the canvas like a slide list: it collapses to a
 * floating button and opens again from it.
 * @returns Open state and the show/hide actions.
 */
export function useMindEditorOutline() {
  const open = ref(readOutlineOpen());
  watch(open, writeOutlineOpen);
  return {
    open,
    /** Shows the outline beside the canvas. */
    show(): void { open.value = true; },
    /** Collapses the outline to its floating button. */
    hide(): void { open.value = false; },
  };
}
