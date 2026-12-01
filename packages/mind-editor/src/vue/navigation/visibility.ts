import { ref, watch } from "vue";

/** Per-browser preference for the outline beside the canvas. */
const OUTLINE_KEY = "quirekit-mind-editor-outline";
/** Window width below which the outline would cover the canvas, so it starts collapsed. */
const OPEN_MIN_WIDTH = 1100;

/** @returns The remembered outline visibility, or open on wide windows when nothing is stored. */
function readOutlineOpen(): boolean {
  try {
    const stored = localStorage.getItem(OUTLINE_KEY);
    if (stored === "open" || stored === "closed") return stored === "open";
  } catch { /* Unavailable storage falls back to the window width. */ }
  return typeof window !== "undefined" && window.innerWidth >= OPEN_MIN_WIDTH;
}

/**
 * Visibility of the outline panel, which stays beside the canvas like a slide list: it collapses to a
 * floating button and opens again from it, from Find or from Ctrl/⌘ + F.
 * @returns Open state, search focus requests and the show/hide actions.
 */
export function useMindEditorOutline() {
  const open = ref(readOutlineOpen()), focusRequest = ref(0);
  watch(open, (value) => {
    try { localStorage.setItem(OUTLINE_KEY, value ? "open" : "closed"); } catch { /* The choice lasts for this page only. */ }
  });
  return {
    open, focusRequest,
    /** @param search - Also moves focus to the search field. */
    show(search = false): void { open.value = true; if (search) focusRequest.value++; },
    /** Collapses the outline to its floating button. */
    hide(): void { open.value = false; },
  };
}
