/**
 * @param area - Viewport containing the public streaming text.
 * @param content - Element sized by the text and line breaks.
 * @param onOverflow - Set keyboard access only when the region has overflow.
 * @returns Cleanup for both the reader scroll listener and the observer.
 */
export function followChatText(area: HTMLElement, content: HTMLElement, onOverflow: (overflow: boolean) => void): () => void {
  const Observer = area.ownerDocument.defaultView?.ResizeObserver;
  if (!Observer) return () => {};
  let following = true;
  /** Preserve manual position until the reader returns to the latest line. */
  const scroll = () => { following = area.scrollHeight - area.clientHeight - area.scrollTop <= 2; };
  // Follow line wraps and panel resizes without forcing layout on every token.
  const observer = new Observer(() => {
    const overflow = area.scrollHeight > area.clientHeight;
    onOverflow(overflow);
    if (!overflow) following = true;
    else if (following) area.scrollTop = area.scrollHeight;
  });
  observer.observe(content);
  observer.observe(area);
  area.addEventListener("scroll", scroll);
  return () => {
    observer.disconnect();
    area.removeEventListener("scroll", scroll);
  };
}
