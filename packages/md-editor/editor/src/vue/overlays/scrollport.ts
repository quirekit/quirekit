/** Client-space vertical bounds of the area a document is visible in. */
export interface MdScrollportBounds {
  /** Top edge of the nearest scrollport, never above the window. */ readonly top: number;
  /** Bottom edge of the nearest scrollport, never below the window. */ readonly bottom: number;
}

/**
 * @param element - Editor element.
 * @returns Client bounds of the nearest scrollport, which clips the document outside it; the window's edges when none scrolls.
 */
export function mdScrollportBounds(element: HTMLElement): MdScrollportBounds {
  const win = element.ownerDocument.defaultView!;
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/(auto|scroll|overlay)/u.test(win.getComputedStyle(parent).overflowY)) {
      const rect = parent.getBoundingClientRect();
      return { top: Math.max(0, rect.top), bottom: Math.min(win.innerHeight, rect.bottom) };
    }
  }
  return { top: 0, bottom: win.innerHeight };
}
