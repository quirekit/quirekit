import { computed, shallowRef, watch, type ComputedRef, type ShallowRef, type StyleValue } from "vue";
import { useMdDocumentLayer } from "./context";
import { mdScrollportBounds } from "./scrollport";
import { placeMdCaretPopup, type MdCaretAnchor, type MdCaretPlacement, type MdCaretPopupSize } from "./caret-placement";

/** Client-space caret line a popup opens beside. */
export interface MdCaretLine {
  /** Left edge the popup aligns with. */ readonly left: number;
  /** Top edge of the line. */ readonly top: number;
  /** Line height. */ readonly height: number;
}

/** What a caret popup needs from the surface that renders it. */
export interface MdCaretPopupOptions {
  /** @returns Editor element whose scrollport clips the document. */ element(): HTMLElement;
  /** @returns Caret line measured with the editor, in client CSS pixels. */ line(): MdCaretLine;
  /** @returns Identity of the request; a new one refreshes the visible bounds even when the line has not moved. */ revision(): unknown;
  /** @returns Client y of the toolbar's bottom edge right now; the popup never opens underneath it. */ chromeBottom(): number;
  /** @returns Tallest scrolling content, apart from the space beside the line. */ cap(): number;
  /** Selector of the element inside the surface whose content scrolls. */ readonly scroller: string;
  /** A pointer press outside the surface. */ dismiss(): void;
}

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
  const anchor = shallowRef<MdCaretAnchor | null>(null), surface = shallowRef<HTMLElement | null>(null);
  // Natural box, as if no space limit applied; `chrome` is the surface's border around the scrolling element.
  const size = shallowRef<MdCaretPopupSize & { readonly chrome: number } | null>(null);
  const placement = computed(() => anchor.value ? placeMdCaretPopup(anchor.value, size.value ?? { width: 0, height: 0 }) : null);
  const ready = computed(() => !!placement.value && !!size.value);
  // The first render is hidden below the line to learn the popup's box; the measured placement replaces it before paint.
  const style = computed<StyleValue>(() => {
    const placed = placement.value, box = size.value;
    if (!placed) return undefined;
    return { left: `${placed.left}px`, ...(placed.side === "bottom" ? { top: `${placed.edge}px` } : { bottom: `calc(100% - ${placed.edge}px)` }),
      ...(box ? { "--md-caret-popup-height": `${Math.min(options.cap(), placed.maxHeight - box.chrome)}px` } : { visibility: "hidden" }) };
  });
  /** Reads the natural box from the scrolling content, so a current space limit never hides how much the popup wants. */
  function measure(): void {
    const element = surface.value, scroller = element?.querySelector<HTMLElement>(options.scroller);
    if (!element || !scroller) return;
    const chrome = element.offsetHeight - scroller.offsetHeight;
    size.value = { width: element.offsetWidth, height: chrome + Math.min(options.cap(), scroller.scrollHeight), chrome };
  }

  let revision: unknown;
  watch(() => [options.line(), options.revision()] as const, ([line, next]) => {
    const origin = layer.value?.getBoundingClientRect();
    if (!origin) { anchor.value = null; return; }
    const current = anchor.value, left = line.left - origin.left, top = line.top - origin.top;
    if (current && next === revision && Math.abs(current.left - left) < 0.5 && Math.abs(current.top - top) < 0.5) return;
    revision = next;
    const bounds = mdScrollportBounds(options.element());
    anchor.value = { left, top, bottom: top + line.height, layerWidth: origin.width,
      clearTop: Math.max(bounds.top, options.chromeBottom()) - origin.top, clearBottom: bounds.bottom - origin.top };
  }, { immediate: true });

  watch(surface, (element, _old, cleanup) => {
    if (!element) { size.value = null; return; }
    const doc = element.ownerDocument, Observer = doc.defaultView?.ResizeObserver, observer = Observer ? new Observer(measure) : null;
    /** @param event - Pointer press anywhere in the page; one outside the popup dismisses it. */
    function outside(event: PointerEvent): void { if (!element!.contains(event.target as Node | null)) options.dismiss(); }
    observer?.observe(element); measure();
    doc.addEventListener("pointerdown", outside, true);
    cleanup(() => { observer?.disconnect(); doc.removeEventListener("pointerdown", outside, true); });
  }, { flush: "post" });
  return { surface, placement, ready, style, measure };
}
