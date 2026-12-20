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
  clearContents: icon('<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="m9 9 6 6m0-6-6 6"/>')
});
