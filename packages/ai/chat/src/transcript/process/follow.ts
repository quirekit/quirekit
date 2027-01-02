/**
 * @param area - Viewport containing the public streaming text.
 * @param content - Element sized by the text and line breaks.
 * @param onOverflow - Set keyboard access only when the region has overflow.
 * @returns Cleanup for both the reader scroll listener and the observer.
 */
export function followChatText(area: HTMLElement, content: HTMLElement, onOverflow: (overflow: boolean) => void): () => void {
  const Observer = area.ownerDocument.defaultView?.ResizeObserver;
  if (!Observer) return () => {};
  let following = true, last = area.scrollTop;
  /** Preserve manual position until the reader returns to the latest line. */
  const scroll = () => {
    const top = area.scrollTop;
    // The event arrives a frame late, when newer text may already sit below. Only moving up means the reader left.
    if (area.scrollHeight - area.clientHeight - top <= 2) following = true;
    else if (top < last) following = false;
    last = top;
  };
  // Follow line wraps and panel resizes without forcing layout on every token.
  const observer = new Observer(() => {
    const overflow = area.scrollHeight > area.clientHeight;
    onOverflow(overflow);
    if (!overflow) following = true;
    else if (following) {
      area.scrollTop = area.scrollHeight;
      last = area.scrollTop;
    }
  });
  observer.observe(content);
  observer.observe(area);
  area.addEventListener("scroll", scroll);
  return () => {
    observer.disconnect();
    area.removeEventListener("scroll", scroll);
  };
}
