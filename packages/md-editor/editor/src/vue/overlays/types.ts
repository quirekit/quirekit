/** Client-space caret line a popup opens beside. */
export interface MdCaretLine {
  /** Left edge the popup aligns with. */ readonly left: number;
  /** Top edge of the line. */ readonly top: number;
  /** Line height. */ readonly height: number;
}

/** What a caret popup needs from the surface that renders it. */
export interface MdCaretPopupOptions {
  /** @returns Editor element whose scrollport clips the document. */ element(): HTMLElement;
  /** @returns Caret line measured with the editor, in client CSS pixels. */ line(): MdCaretLine;
  /** @returns Identity of the request; a new one refreshes the visible bounds even when the line has not moved. */ revision(): unknown;
  /** @returns Client y of the toolbar's bottom edge right now; the popup never opens underneath it. */ chromeBottom(): number;
  /** @returns Tallest scrolling content, apart from the space beside the line. */ cap(): number;
  /** Selector of the element inside the surface whose content scrolls. */ readonly scroller: string;
  /** A pointer press outside the surface. */ dismiss(): void;
}
