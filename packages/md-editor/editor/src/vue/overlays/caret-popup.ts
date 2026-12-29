import { computed, shallowRef, watch, type ComputedRef, type ShallowRef, type StyleValue } from "vue";
import { useMdDocumentLayer } from "./context";
import { createMdCaretPositioner } from "./positioner";
import type { MdCaretPlacement } from "./caret-placement";
import type { MdCaretPopupOptions } from "./types";

/** Reactive placement of a popup rendered as an absolute child of the document layer. */
export interface MdCaretPopup {
  /** Template ref of the popup's outer box. */ readonly surface: ShallowRef<HTMLElement | null>;
  /** Current placement; null outside a document layer. */ readonly placement: ComputedRef<MdCaretPlacement | null>;
  /** Whether the popup has been measured and shows at its final place. */ readonly ready: ComputedRef<boolean>;
  /** Position and `--md-caret-popup-height`, the limit for the scrolling element. */ readonly style: ComputedRef<StyleValue>;
  /** Re-reads the popup's box after its content changed without resizing it. */ measure(): void;
}

/**
 * Attaches a popup to a caret line inside the document layer. The browser scrolls it with the text;
 * scrolling alone neither repositions it nor changes its side.
 * @param options - Geometry sources and dismissal owned by the rendering surface.
 * @returns Template ref, placement and style for that surface.
 */
export function useMdCaretPopup(options: MdCaretPopupOptions): MdCaretPopup {
  const layer = useMdDocumentLayer();
  const surface = shallowRef<HTMLElement | null>(null);
  const current = shallowRef<ReturnType<ReturnType<typeof createMdCaretPositioner>["read"]>>();
  const positioner = createMdCaretPositioner(options, value => { current.value = value; });
  watch(() => [options.line(), options.revision(), layer.value], () => positioner.update(layer.value), { immediate:true });
  watch(surface, (element, _old, cleanup) => {
    if (element) cleanup(positioner.attach(element));
  }, { flush:"post" });
  return { surface, placement:computed(() => current.value?.placement ?? null), ready:computed(() => !!current.value?.ready),
    style:computed(() => current.value?.style), measure:positioner.measure };
}
