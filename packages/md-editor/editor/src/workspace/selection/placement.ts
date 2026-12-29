import type { MdFloatingAnchor, MdFloatingPlacement, MdFloatingSize } from "./types";

/** Space between the selection and the toolbar. */
export const mdFloatingGap = 8;
/** Smallest distance kept from the layer's left and right edges. */
export const mdFloatingMargin = 8;

/**
 * Places the selection toolbar in layer coordinates, so the browser scrolls it with the document.
 * @param anchor - Layer-local selection geometry.
 * @param size - Measured toolbar box.
 * @returns Above the selection when that clears the top chrome, otherwise below it; clamped to the layer width.
 */
export function placeMdFloatingToolbar(anchor: MdFloatingAnchor, size: MdFloatingSize): MdFloatingPlacement {
  const limit = Math.max(mdFloatingMargin, anchor.layerWidth - size.width - mdFloatingMargin);
  const left = Math.min(limit, Math.max(mdFloatingMargin, anchor.center - size.width / 2));
  const above = anchor.top - mdFloatingGap - size.height;
  return above >= anchor.clearTop
    ? { left, top: above, side: "top" }
    : { left, top: anchor.bottom + mdFloatingGap, side: "bottom" };
}

/**
 * Render invisibly until the measured size is known, then clamp inside the document layer.
 * @param anchor - Settled selection in CSS pixels.
 * @param size - Mounted action surface, if measured.
 * @returns Shared side marker and inline coordinates.
 */
export function floatingAttributes(anchor: MdFloatingAnchor, size: MdFloatingSize | null) {
  const placed = size ? placeMdFloatingToolbar(anchor, size) : null;
  return {
    "data-side": placed?.side,
    style: placed ? { left: `${placed.left}px`, top: `${placed.top}px` }
      : { left: `${anchor.center}px`, top: `${anchor.top}px`, visibility: "hidden" as const },
  };
}

/**
 * A host action can change the toolbar's width at any time.
 * @param element - Toolbar surface in the source owner document.
 * @param publish - Report its new border box.
 * @returns Cleanup for unmount or a new selection.
 */
export function observeFloatingSize(element: HTMLElement, publish: (size: MdFloatingSize) => void): () => void {
  const read = (): void => publish({ width: element.offsetWidth, height: element.offsetHeight });
  const Observer = element.ownerDocument.defaultView?.ResizeObserver, observer = Observer ? new Observer(read) : null;
  observer?.observe(element);
  read();
  return () => observer?.disconnect();
}
