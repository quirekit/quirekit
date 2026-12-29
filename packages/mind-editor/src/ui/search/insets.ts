import type { MindMapViewInsets } from "@quirekit/mind-map-simple";

/**
 * Measures the part of the canvas the find bar covers, so the current match is moved clear of it.
 * A bar covering most of a narrow canvas's width is treated as covering the top instead.
 * @param canvas - Canvas element. @param root - Workspace root holding the bar.
 * @returns Covered edges in canvas CSS pixels; empty when the bar is not over the canvas.
 */
export function mindSearchInsets(canvas: HTMLElement | null | undefined, root: HTMLElement | null | undefined): MindMapViewInsets {
  const panel = root?.querySelector<HTMLElement>(".qk-mind-search"), card = panel?.closest<HTMLElement>("[role='dialog']") ?? panel;
  if (!canvas || !card) return {};
  const area = canvas.getBoundingClientRect(), box = card.getBoundingClientRect();
  if (box.right <= area.left || box.left >= area.right || box.bottom <= area.top || box.top >= area.bottom) return {};
  const right = area.right - box.left;
  return right < area.width * 0.6 ? { right } : { top: box.bottom - area.top };
}
