/** Product root request to show one ribbon tab. */
export const classicEditorRibbonTabRequestEventName = "quirekit:classic-ribbon-tab-request";

/**
 * Shows a ribbon tab from outside the ribbon, such as a status item.
 * @param root - Mounted product root.
 * @param tabId - Ribbon tab contribution id; unavailable tabs are ignored.
 */
export function revealClassicEditorRibbonTab(root: HTMLElement, tabId: string): void {
  const view = root.ownerDocument.defaultView;
  if (view) root.dispatchEvent(new view.CustomEvent(classicEditorRibbonTabRequestEventName, { detail: tabId }));
}
