import { mdFloatingGap, mdFloatingMargin } from "../../workspace/selection/placement";

/** Caret-line geometry local to the document layer, in CSS pixels. */
export interface MdCaretAnchor {
  /** Horizontal start of the popup: the queried paragraph's start or the caret. */ readonly left: number;
  /** Top edge of the caret line. */ readonly top: number;
  /** Bottom edge of the caret line. */ readonly bottom: number;
  /** Layer width; the popup stays inside it. */ readonly layerWidth: number;
  /** Lowest layer coordinate covered by sticky chrome or the scrollport's top edge. */ readonly clearTop: number;
  /** Layer coordinate of the scrollport's bottom edge. */ readonly clearBottom: number;
}

/** Measured popup box, in CSS pixels. */
export interface MdCaretPopupSize {
  /** Popup width. */ readonly width: number;
  /** Height the popup wants before any space limit. */ readonly height: number;
}

/** Where a popup attaches inside the document layer. */
export interface MdCaretPlacement {
  /** Left edge from the layer origin. */ readonly left: number;
  /** Layer coordinate of the popup's top edge when below the line, of its bottom edge when above. */ readonly edge: number;
  /** Side of the caret line the popup sits on. */ readonly side: "top" | "bottom";
  /** Height the popup may take before its content scrolls. */ readonly maxHeight: number;
}

/** Smallest height limit, so a short scrollport still shows a few entries. */
export const mdCaretPopupMinHeight = 96;

/**
 * Places a caret popup in layer coordinates, so the browser scrolls it with the caret line.
 * @param anchor - Layer-local caret line and visible bounds.
 * @param size - Measured popup box.
 * @returns Below the line when it fits or has more room there, otherwise above; clamped to the layer width and the visible height.
 */
export function placeMdCaretPopup(anchor: MdCaretAnchor, size: MdCaretPopupSize): MdCaretPlacement {
  const limit = Math.max(mdFloatingMargin, anchor.layerWidth - size.width - mdFloatingMargin);
  const left = Math.min(limit, Math.max(mdFloatingMargin, anchor.left));
  const below = anchor.clearBottom - mdFloatingMargin - anchor.bottom - mdFloatingGap;
  const above = anchor.top - mdFloatingGap - anchor.clearTop - mdFloatingMargin;
  return size.height <= below || below >= above
    ? { left, edge: anchor.bottom + mdFloatingGap, side: "bottom", maxHeight: Math.max(mdCaretPopupMinHeight, below) }
    : { left, edge: anchor.top - mdFloatingGap, side: "top", maxHeight: Math.max(mdCaretPopupMinHeight, above) };
}
