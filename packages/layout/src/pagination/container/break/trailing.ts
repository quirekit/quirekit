import type { QuireMeasuredItemList } from "../types";

/**
 * Checks whether the page may end at or after an item that fits, given the space items need below them when the page
 * breaks right after them. Only items that fit without that space but not with it look ahead: the page can still end
 * after a later item that fits with its own space, so a run of small parts near the page bottom is kept or moved
 * together. The last item of the container never breaks after itself.
 *
 * @param items - Container items in flow order.
 * @param index - Item being accepted.
 * @param height - Page height used once the item is accepted.
 * @param available - Height available on the page.
 * @returns Whether the item may be accepted.
 */
export function canQuirePageEndAfter(
  items: QuireMeasuredItemList,
  index: number,
  height: number,
  available: number
): boolean {
  let used = height;
  for (let current = index; current < items.length; current += 1) {
    const item = items.at(current)!;
    if (used + Math.max(0, item.pageBreakTrailing ?? 0) <= available || current === items.length - 1) return true;
    const next = items.at(current + 1)!;
    if (item.breakAfter !== undefined || next.breakBefore === "page") return false;
    used += Math.max(0, next.gapBefore ?? 0) + Math.max(0, next.height);
    if (used > available) return false;
  }
  return true;
}
