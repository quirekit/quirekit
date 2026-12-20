/** @param content - Mounted menu navigation surface. */
export function revealNestedMenuItem(content: HTMLElement): void {
  if (!content.isConnected) return;
  const id = content.getAttribute("aria-activedescendant");
  const item = id && content.ownerDocument.getElementById(id);
  if (!item || !content.contains(item)) return;
  // Ark handles the menu surface itself. Only reveal inner scroll owners here;
  // scrolling the page would detach a fixed menu from its captured source block.
  for (let parent = item.parentElement; parent && parent !== content; parent = parent.parentElement) {
    if (parent.scrollHeight <= parent.clientHeight || !/(auto|scroll)/u.test(getComputedStyle(parent).overflowY)) continue;
    const bounds = parent.getBoundingClientRect(), row = item.getBoundingClientRect();
    const top = bounds.top + parent.clientTop, bottom = top + parent.clientHeight;
    const delta = row.top < top ? row.top - top : row.bottom > bottom ? row.bottom - bottom : 0;
    if (delta) parent.scrollTop += delta;
  }
}
