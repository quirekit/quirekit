import { classicEditorMarksWidth } from "./geometry";
import type { ClassicEditorScrollInset } from "./types";

/**
 * Keeps what is scrolled into view, such as the caret, out of the strip that marks take at the end of the window.
 * The editor reads the inset anew every time it scrolls.
 * @param root - Product root that tells whether there is such a strip.
 * @param inset - Distances kept from the edges otherwise.
 * @returns The same distances, with the strip added while it shows.
 */
export function createClassicEditorScrollInset(root: HTMLElement, inset: ClassicEditorScrollInset): ClassicEditorScrollInset {
  return {
    ...inset,
    get right() { return inset.right + (root.dataset.companionStrip === undefined ? 0 : classicEditorMarksWidth); }
  };
}
