/** @param viewport - Native scrolling row. @param rtl - Current physical direction. @returns Logical distance from the start, clamped against overscroll. */
export function readScrollOffset(viewport: HTMLElement, rtl: boolean): number {
  return Math.max(0, Math.min(viewport.scrollWidth - viewport.clientWidth, rtl ? -viewport.scrollLeft : viewport.scrollLeft));
}

/** @param viewport - Native scrolling row. @param value - Logical distance from the start. @param rtl - Current physical direction. @param behavior - Native scrolling behavior. */
export function writeScrollOffset(viewport: HTMLElement, value: number, rtl: boolean, behavior: ScrollBehavior): void {
  const offset = Math.max(0, Math.min(viewport.scrollWidth - viewport.clientWidth, value));
  viewport.scrollTo({ left: rtl ? -offset : offset, behavior });
}

/** @param target - Wheel target within the viewport. @param viewport - Owner's scroll boundary. @returns Whether a field or nested scroller owns the original wheel gesture. */
export function wheelBelongsToChild(target: Element, viewport: HTMLElement): boolean {
  const owner = target.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [role="spinbutton"], [role="combobox"], [role="listbox"], [role="menu"], [role="dialog"], [data-scope="popover"][data-part="content"]');
  if (owner && viewport.contains(owner)) return true;
  for (let current: Element | null = target; current && current !== viewport; current = current.parentElement) {
    const style = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (!style) continue;
    if (/(auto|scroll)/u.test(style.overflowX) && current.scrollWidth > current.clientWidth) return true;
    if (/(auto|scroll)/u.test(style.overflowY) && current.scrollHeight > current.clientHeight) return true;
  }
  return false;
}

/** @param target - Real focused field or action. @param viewport - The sole scroll owner. @param rtl - Current physical direction. */
export function revealElement(target: HTMLElement, viewport: HTMLElement, rtl: boolean): void {
  const item = target.getBoundingClientRect();
  const bounds = viewport.getBoundingClientRect();
  const start = item.left - bounds.left;
  const end = item.right - bounds.right;
  const delta = item.width > bounds.width ? (rtl ? end : start) : start < 0 ? start : end > 0 ? end : 0;
  if (Math.abs(delta) > 0.5) viewport.scrollTo({ left: viewport.scrollLeft + delta, behavior: "instant" });
}

/**
 * @param element - Sole scroll owner.
 * @param rtl - Current physical direction.
 * @param event - Vertical wheel gesture inside the strip.
 * @returns Whether the viewport moved and consumed the gesture.
 */
export function scrollWithWheel(element: HTMLElement, rtl: boolean, event: WheelEvent): boolean {
  const ownerWindow = element.ownerDocument.defaultView;
  const constructor = ownerWindow?.Element;
  if (!event.cancelable || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.deltaX !== 0 || event.deltaY === 0) return false;
  if (!constructor || !(event.target instanceof constructor) || wheelBelongsToChild(event.target, element)) return false;
  const multiplier = event.deltaMode === 2 ? element.clientWidth : event.deltaMode === 1 ? Number.parseFloat(ownerWindow?.getComputedStyle(element).lineHeight ?? "") || 20 : 1;
  const offset = readScrollOffset(element, rtl);
  const next = Math.max(0, Math.min(element.scrollWidth - element.clientWidth, offset + event.deltaY * multiplier));
  if (Math.abs(next - offset) < 0.5) return false;
  event.preventDefault();
  writeScrollOffset(element, next, rtl, "instant");
  return true;
}
