/**
 * Wraps original insertion artwork in the public compact icon geometry contract.
 * @param geometry - Trusted paths drawn on the 24-unit grid.
 * @returns Monochrome SVG with the same stroke and safe inset as standard icons.
 */
function icon(geometry: string): string {
  return `<svg data-icon-style="lucide-custom" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${geometry}</svg>`;
}

/** Distinct document and graphic tasks that lack an exact standard glyph. */
export const insertIconSvg = Object.freeze({
  textAutoFit: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10"/><path d="M7 12h7"/><path d="m9 17 3 3 3-3"/><path d="M12 15v5"/>'),
  designTheme: icon('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16"/><path d="M11 10h7"/><path d="M11 14h4"/>'),
  shapeEffects: icon('<rect x="3" y="3" width="13" height="13" rx="2"/><path d="M19 8v10a3 3 0 0 1-3 3H8"/>'),
  pictureEffects: icon('<rect x="3" y="3" width="13" height="13" rx="2"/><circle cx="7.5" cy="7.5" r="1.5"/><path d="m16 12-3-3-7 7"/><path d="M19 8v10a3 3 0 0 1-3 3H8"/>'),
  textEffects: icon('<path d="M4 17 9.5 4h1L16 17"/><path d="M6.4 12h7.2"/><path d="M19 9v9a2 2 0 0 1-2 2H9"/>'),
  replaceImage: icon('<path d="M11 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6"/><path d="m3 16 5-5 4 4"/><path d="M15 15a3.5 3.5 0 0 1 6-1.5"/><path d="M21 11v2.5h-2.5"/><path d="M21 19a3.5 3.5 0 0 1-6 1.5"/><path d="M15 23v-2.5h2.5"/>'),
  resetImage: icon('<path d="M12 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6"/><path d="m3 16 5-5 4 4"/><path d="M15.5 18a3.5 3.5 0 1 0 1-2.5L15 17"/><path d="M15 13.5V17h3.5"/>'),
  cropToShape: icon('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/><circle cx="12" cy="12" r="3"/>'),
  transparency: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h6V3"/><path d="M9 15h6V9h6"/><path d="M15 21v-6"/><path d="M3 15h6v6"/>'),
  compressImage: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 7 4 4"/><path d="M11 7.5V11H7.5"/><path d="m17 17-4-4"/><path d="M13 16.5V13h3.5"/>'),
  gradientFill: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 21 21 8"/><path d="m13 21 8-8"/><path d="m18 21 3-3"/>'),
  lineDash: icon('<path d="M3 6h18"/><path d="M3 12h5"/><path d="M11 12h5"/><path d="M19 12h2"/><path d="M3 18h2"/><path d="M8 18h2"/><path d="M13 18h2"/><path d="M18 18h2"/>'),
  lineWeight: icon('<path d="M3 5h18" stroke-width="1"/><path d="M3 11h18"/><path d="M3 18h18" stroke-width="3.5"/>'),
  characterSpacing: icon('<path d="M4 14 7.5 4h1L12 14"/><path d="M5.4 10h5.2"/><path d="M13 4l3.5 10L20 4"/><path d="M3 19h18"/><path d="m6 17-3 2 3 2"/><path d="m18 17 3 2-3 2"/>'),
  tableCellMargins: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="8" y="8" width="8" height="8" stroke-dasharray="2 2"/>'),
  chartSwitchRowColumn: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 3v18"/><path d="m13 13 5 5"/><path d="M18 14v4h-4"/>'),
  pictureStyles: icon('<rect x="2" y="2" width="20" height="20" rx="2"/><rect x="6" y="6" width="12" height="12"/><path d="m6 15 3-3 4 4"/>'),
  chartElements: icon('<path d="M3 3v18h18"/><path d="M7 17v-4"/><path d="M11 17V9"/><path d="M15 17v-6"/><path d="M18 5h3"/><path d="M18 9h3"/>'),
  chartColors: icon('<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>'),
  guides: icon('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18" stroke-dasharray="2 3"/><path d="M3 15h18" stroke-dasharray="2 3"/>'),
  laserPointer: icon('<path d="m3 21 9.5-9.5"/><circle cx="16" cy="8" r="3"/><path d="M16 2v1.5"/><path d="M22 8h-1.5"/><path d="m20.2 3.8-1.1 1.1"/>'),
  textBoxVertical: icon('<path d="M14 21h1"/><path d="M14 3h1"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 14v1"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M3 9v1"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M5 3a2 2 0 0 0-2 2"/><path d="M9 21h1"/><path d="M9 3h1"/><path d="M16 7v10"/><path d="M12 7v8"/><path d="M8 7v6"/>'),
  figureCaption: icon('<rect x="4" y="3" width="16" height="11" rx="2"/><path d="m5 12 5-5 4 4 2-2 3 3M6 18h12M9 21h6"/>'),
  whiteboard: icon('<path d="M3 4h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM8 17l-2 4m10-4 2 4M7 12c1-5 3-5 4-2s3 3 6-2"/>'),
  textDiagram: icon('<path d="m5 3-3 4 3 4m5-8 3 4-3 4M7 14v3a2 2 0 0 0 2 2h5m-3-3 3 3-3 3"/><rect x="16" y="12" width="6" height="8" rx="1"/>'),
  // The product mark as a face: its page outline speaks through the pen nib.
  bot: icon('<path d="M17.6 17.6H8.2a4.7 4.7 0 0 1-4.7-4.7V8.2a4.7 4.7 0 0 1 4.7-4.7h4.7a4.7 4.7 0 0 1 4.7 4.7ZM8.4 9.3v2.4M12.7 9.3v2.4"/><path fill="currentColor" stroke="none" d="M15 19.2c2.7-.1 4.6.4 6.6 2.4c-2-2-2.5-3.9-2.4-6.6Z"/>'),
  documentOutline: icon('<path d="M4 6h.01M9 6h11M8 12h.01M13 12h7M8 18h.01M13 18h7"/>'),
  mindMap: icon('<rect x="2" y="9" width="7" height="6" rx="1.5"/><path d="M9 12h12M9 12c3 0 3-7 6-7h6M9 12c3 0 3 7 6 7h6"/>'),
  markdown: icon('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.5 15.5v-7l3 3 3-3v7M17 8.5v7m-3-3 3 3 3-3"/>'),
  textFrame: icon('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M8 9.5v-1h8v1M12 8.5v7M10.5 15.5h3"/>'),
  contentControl: icon('<path d="M7 5H3v14h4M17 5h4v14h-4M8 12h8"/>'),
  textBlock: icon('<path d="M4 6h16M4 12h16M4 18h9"/>'),
  dropDownField: icon('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m13 10.5 2.5 2.5 2.5-2.5"/>'),
  comboBoxField: icon('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6.5 9.5v5M12.5 10.5 15 13l2.5-2.5"/>'),
  // Where a section starts; a spread puts even pages on the left and odd pages on the right.
  sectionNextPage: icon('<path d="M5 2v3h14V2M12 8.5V16M9 13.5l3 3 3-3M5 22v-2h14v2"/>'),
  sectionContinuous: icon('<path d="M4 6h16M4 18h16M4 12h.01M8 12h.01M12 12h.01M16 12h.01M20 12h.01"/>'),
  sectionEvenPage: icon('<path d="M4 4h8v16H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" fill="currentColor" fill-opacity=".32" stroke="none"/><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M12 4v16M6 10h2M6 14h2"/>'),
  sectionOddPage: icon('<path d="M12 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-8Z" fill="currentColor" fill-opacity=".32" stroke="none"/><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M12 4v16M16 10h2M16 14h2"/>'),
  sectionBreak: icon('<path d="M4 3h16M4 7h10M3 12h3m4 0h4m4 0h3M4 17h16M4 21h10"/>'),
  footnote: icon('<path d="M15 3H5v18h14V10M8 7h4M8 11h4M8 16h8M8 19h4m8-16 2-1v5"/>'),
  pageNotes: icon('<path d="M5 3h14v18H5ZM8.5 7h7m-7 4h7M5 15h14m-10.5 3h4"/>'),
  noteEdit: icon('<path d="M11 21H5V3h14v6M8.5 7h7M5 15h6"/><path d="m15 21 .7-3 4.3-4.3a1.4 1.4 0 0 1 2 2L17.9 20Z"/>'),
  stickyNote: icon('<path d="M20 13V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7l7-7h-5a2 2 0 0 0-2 2v5M8 9h8"/>'),
  notesPage: icon('<rect x="4" y="2.5" width="16" height="19" rx="2"/><path d="M8 6.5h8v5H8ZM8 15h8m-8 3h5"/>'),
  endnote: icon('<path d="M8 3H4v14m4-10h12v14H8ZM11 12h6m-6 4h6m-6 3h3"/>'),
  animation: icon('<rect x="11" y="6" width="10" height="12" rx="2"/><path d="M3 9h5M5 12h3M3 15h5"/>'),
  slideTransition: icon('<rect x="3" y="9" width="13" height="10" rx="2"/><path d="M8 5h11a2 2 0 0 1 2 2v8"/>'),
  animationEntrance: icon('<rect x="11" y="5" width="10" height="14" rx="2"/><path d="M2 12h11m-4-4 4 4-4 4"/>'),
  animationEmphasis: icon('<rect x="8" y="8" width="8" height="8" rx="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>'),
  animationExit: icon('<rect x="3" y="5" width="10" height="14" rx="2"/><path d="M10 12h11m-4-4 4 4-4 4"/>'),
  freehand: icon('<path d="M3 16c2-6 4-9 6-6s1 8 4 7 3-9 6-9c1 0 2 1 2 3"/>'),
  editPoints: icon('<path d="M6 18 4 7l9-3 7 9-6 6Z"/><rect x="2.5" y="5.5" width="3" height="3"/><rect x="11.5" y="2.5" width="3" height="3"/><rect x="18.5" y="11.5" width="3" height="3"/><rect x="12.5" y="17.5" width="3" height="3"/><rect x="4.5" y="16.5" width="3" height="3"/>'),
  chartRadar: icon('<path d="M12 3 21 9.5 17.5 20h-11L3 9.5Z"/><path d="m12 7.5 4.5 3.5-2.5 5.5-5-1L7.5 11Z"/>'),
  chartDoughnut: icon('<path d="M12 3a9 9 0 1 0 9 9h-5a4 4 0 1 1-4-4ZM16 3v5h5a9 9 0 0 0-5-5Z"/>')
});
