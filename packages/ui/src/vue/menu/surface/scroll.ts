import { watch, type ComponentPublicInstance } from "vue";

import { revealNestedMenuItem } from "../../../components/menu/surface/scroll";
export { revealNestedMenuItem };

/** @param content - Lazy menu surface, absent when dismissed. @param open - Accepted menu visibility. */
export function useNestedMenuScroll(content: () => ComponentPublicInstance | HTMLElement | undefined, open: () => boolean): void {
  watch([content, open], ([instance, visible], _previous, cleanup) => {
    if (!visible) return;
    const element = instance && ("$el" in instance ? instance.$el as HTMLElement : instance);
    if (!element || element.nodeType !== 1) return;
    // Observe one accepted ARIA value, never the menu subtree or document.
    // This also covers typeahead and avoids competing with Ark's key handling.
    const Observer = element.ownerDocument.defaultView?.MutationObserver;
    if (!Observer) return;
    const observer = new Observer(() => revealNestedMenuItem(element));
    observer.observe(element, { attributes: true, attributeFilter: ["aria-activedescendant"] });
    cleanup(() => observer.disconnect());
    revealNestedMenuItem(element);
  }, { flush: "post", immediate: true });
}
