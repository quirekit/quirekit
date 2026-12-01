/**
 * Wraps mind map artwork in the public compact icon geometry contract.
 * @param geometry - Trusted paths drawn on the 24-unit grid.
 * @returns Monochrome SVG with the same stroke and safe inset as standard icons.
 */
function icon(geometry: string): string {
  return `<svg data-icon-style="lucide-custom" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${geometry}</svg>`;
}

/**
 * Mind map authoring actions. In the four topic icons the outlined box is the selected topic and
 * the filled box is the topic the action adds, so their position tells the actions apart. The branch
 * pair uses the boxed plus and minus of tree controls.
 */
export const mindMapIconSvg = Object.freeze({
  mindTopic: icon('<rect x="10" y="3" width="11" height="7" rx="1.5"/><rect x="10" y="14" width="11" height="7" rx="1.5" fill="currentColor"/><path d="M3 6.5h7M6 6.5v11h4"/>'),
  mindSubtopic: icon('<rect x="2" y="3" width="11" height="7" rx="1.5"/><rect x="11" y="14" width="11" height="7" rx="1.5" fill="currentColor"/><path d="M6 10v7.5h5"/>'),
  mindParentTopic: icon('<rect x="2" y="3" width="11" height="7" rx="1.5" fill="currentColor"/><rect x="11" y="14" width="11" height="7" rx="1.5"/><path d="M6 10v7.5h5"/>'),
  mindFloatingTopic: icon('<rect x="2" y="3" width="10" height="7" rx="1.5"/><rect x="12" y="14" width="10" height="7" rx="1.5" fill="currentColor"/>'),
  mindRelation: icon('<rect x="2" y="15" width="7" height="6" rx="1.5"/><rect x="15" y="3" width="7" height="6" rx="1.5"/><path d="M5.5 15C5.5 9 9 6 14 6"/><path d="m11.5 3.5 2.5 2.5-2.5 2.5"/>'),
  mindSummary: icon('<path d="M3 5h7M3 12h7M3 19h7"/><path d="M13 4c1.5 0 2 .8 2 2.5v3c0 1.5.8 2.5 2 2.5-1.2 0-2 1-2 2.5v3c0 1.7-.5 2.5-2 2.5"/><path d="M17 12h4"/>'),
  mindBoundary: icon('<rect x="2" y="3" width="20" height="18" rx="4" stroke-dasharray="3 2.6"/><path d="M7 9.5h10M7 14.5h7"/>'),
  mindLayout: icon('<rect x="2" y="9" width="6" height="6" rx="1.5"/><rect x="16" y="3" width="6" height="5" rx="1.5"/><rect x="16" y="16" width="6" height="5" rx="1.5"/><path d="M8 12h4M12 5.5v13M12 5.5h4M12 18.5h4"/>'),
  marqueeSelect: icon('<path d="M10 3H5a2 2 0 0 0-2 2v5M3 14v1M20 10V5a2 2 0 0 0-2-2h-4M10 21H5a2 2 0 0 1-2-2"/><path d="m13 13 8 3-3.5 1.5L16 21Z"/>'),
  mindExpandBranch: icon('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12h8M12 8v8"/>'),
  mindCollapseBranch: icon('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12h8"/>'),
  mindStyle: icon('<path d="m18.5 2.5 3 3-9 9-3-3Z"/><path d="M9.5 11.5C7 11.5 5 13.5 5 16c0 2-1 3-3 3.5 3.5 1.5 9.5 0 9.5-4.5"/>'),
});
