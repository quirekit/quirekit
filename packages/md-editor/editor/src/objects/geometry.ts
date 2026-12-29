import type { MdObjectRect } from "./types";

/**
 * Projects viewport geometry into the document layer.
 * @param layer - Mounted document layer.
 * @param rect - Client rectangle measured in the same frame.
 * @returns Layer-local rectangle; unchanged while the document scrolls.
 */
export function projectMdLayerRect(layer: HTMLElement | undefined, rect: MdObjectRect): MdObjectRect {
  const origin = layer?.getBoundingClientRect();
  return origin ? { left: rect.left - origin.left, top: rect.top - origin.top, width: rect.width, height: rect.height } : rect;
}

/**
 * @param toolbar - Mounted document toolbar when pinned above the editable surface.
 * @returns Bottom edge that a sticky object bar may not overlap.
 */
export function mdToolbarBottom(toolbar?: HTMLElement | null): number {
  if (!toolbar || toolbar.hidden) return 0;
  return (Number.parseFloat(getComputedStyle(toolbar).top) || 0) + toolbar.offsetHeight;
}
