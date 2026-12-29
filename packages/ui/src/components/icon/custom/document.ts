/**
 * Wraps original document artwork in the public compact icon geometry contract.
 * @param geometry - Trusted paths drawn on the 24-unit grid.
 * @returns Monochrome SVG with the same stroke and safe inset as standard icons.
 */
function icon(geometry: string): string {
  return `<svg data-icon-style="lucide-custom" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${geometry}</svg>`;
}

/** Preserve the document or container while changing its destination, pages or contents. */
export const documentIconSvg = Object.freeze({
  blockInsertAbove: icon('<rect x="4" y="12" width="16" height="9" rx="2"/><path d="M4 6h3m10 0h3M12 3v6M9 6h6"/>'),
  blockInsertBelow: icon('<rect x="4" y="3" width="16" height="9" rx="2"/><path d="M4 18h3m10 0h3M12 15v6M9 18h6"/>'),
  equation: icon('<path d="M2 12h3l3 8 4-16h10m-9 7 7 8m0-8-7 8"/>'),
  fillSeries: icon('<rect x="3" y="3" width="11" height="18" rx="2"/><path d="M3 9h11M3 15h11M19 4v15M16 16l3 3 3-3"/>'),
  dataValidation: icon('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 8h18M8 14l3 3 5-6"/>'),
  saveAs: icon('<path d="M10 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v2M8 3v6h7V3M7 21v-7h5"/><path d="m14 18 5-5 2 2-5 5-3 1z"/>'),
  extractPages: icon('<path d="M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l4 4v3M12 3v5h5M8 15h13m-4-4 4 4-4 4"/>'),
  // Lines of text on a tinted block, apart from the paint bucket that fills behind characters.
  paragraphShading: icon('<rect x="2.5" y="3.5" width="19" height="17" rx="2" fill="currentColor" stroke="none" fill-opacity=".26"/><path d="M6.5 8h11M6.5 12h11M6.5 16h6"/>'),
  watermark: icon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 12.5 13 8M11 16l4.5-4.5"/>'),
  // Page commands share one upright sheet; only what is drawn on it differs.
  pageBackground: icon('<rect x="5" y="3" width="14" height="18" rx="2" fill="currentColor" fill-opacity=".32"/>'),
  pageMargins: icon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 11V7h3M15 13v4h-3"/>'),
  documentGrid: icon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 3v18M5 9h14M5 15h14"/>'),
  pageNumber: icon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m10.5 12.5 1.7-1.2V17M10.5 17h3.4"/>'),
  pageBorder: icon('<rect x="5" y="3" width="14" height="18" rx="2"/><rect x="9" y="7" width="6" height="10"/>'),
  // Commands on characters and pasted text.
  dropCap: icon('<path d="m3 14 4.5-11L12 14M4.5 10.5h6M16 4h5M16 9h5M16 14h5M3 20h18"/>'),
  phoneticGuide: icon('<path d="m7.5 2.5 2 1.8M14 4.3l3.5-1.6M4 10h16M12 7.5V10M16.5 10C15 15 11 19 5 21M7.5 10C9 15 13 19 19 21"/>'),
  enclosedCharacter: icon('<circle cx="12" cy="12" r="10"/><path d="M7 9.5h10M12 7v2.5M15 9.5c-1 3.5-3.5 6-7 7.5M9 9.5c1 3.5 3.5 6 7 7.5"/>'),
  autoCorrect: icon('<path d="m2 19 5-13 5 13M3.6 15h6.8M14 9h8M19 6l3 3-3 3"/>'),
  pasteText: icon('<path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M8.5 11.5h7M12 11.5V18"/>'),
  clearContents: icon('<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="m9 9 6 6m0-6-6 6"/>')
});
