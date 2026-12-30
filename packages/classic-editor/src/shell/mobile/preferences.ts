import type { ClassicEditorContribution, ClassicEditorUiController } from "../../types";
import type { ClassicMobileDesktopPreferences } from "./types";

// UI ownership survives theme/locale Shell replacement. Primitive preferences
// must not keep an editor, document, or semantic snapshot alive through this map.
const desktopPreferences = new WeakMap<ClassicEditorUiController, ClassicMobileDesktopPreferences>();
/** Which of the right and document panels was visible at the last compact reconciliation. */
const compactOverlays = new WeakMap<ClassicEditorUiController, { readonly right: boolean; readonly document: boolean }>();

/**
 * Applies a breakpoint transition once per UI owner, including Shell remounts.
 * In compact chrome the right and document panels share one overlay, so the newer one closes the other.
 * @param ui - Instance-owned UI state, independent from the current Shell.
 * @param compact - Whether the current host requires mobile presentation.
 * @param contributions - Panels that manage their own transition between compact and desktop.
 */
export function reconcileClassicMobilePreferences(
  ui: ClassicEditorUiController, compact: boolean, contributions: readonly ClassicEditorContribution[] = []
): void {
  const saved = desktopPreferences.get(ui);
  if (compact === !!saved) {
    if (compact) keepOneCompactOverlay(ui);
    return;
  }
  // Only inspect the active panel on a breakpoint transition, never on ordinary editor updates.
  /** @param id - Active panel of one place. @returns Whether it keeps its open state across breakpoints. */
  const preserved = (id: string | null) => contributions.some(item => item.kind === "sidebar-panel" && item.id === id && item.preserveOnResize);
  const right = preserved(ui.state.rightSidebar.activePanelId);
  const document = preserved(ui.state.documentSidebar.activePanelId);
  if (!saved) {
    const state = ui.state;
    desktopPreferences.set(ui, {
      zoom: state.zoom, zoomMode: state.zoomMode,
      leftVisible: state.leftSidebar.visible, rightVisible: state.rightSidebar.visible,
      documentVisible: state.documentSidebar.visible
    });
    // Record the transition before synchronous UI subscribers re-enter it.
    ui.setSidebarVisible("left", false);
    if (!right) ui.setSidebarVisible("right", false);
    if (!document) ui.setSidebarVisible("document", false);
    keepOneCompactOverlay(ui);
    ui.setZoomMode("fit-content");
    return;
  }
  desktopPreferences.delete(ui);
  compactOverlays.delete(ui);
  ui.setSidebarVisible("left", saved.leftVisible);
  if (!right) ui.setSidebarVisible("right", saved.rightVisible);
  if (!document) ui.setSidebarVisible("document", saved.documentVisible);
  ui.setZoom(saved.zoom);
  ui.setZoomMode(saved.zoomMode);
}

/** @param ui - Instance-owned UI state in compact chrome. */
function keepOneCompactOverlay(ui: ClassicEditorUiController): void {
  const previous = compactOverlays.get(ui);
  const right = ui.state.rightSidebar.visible;
  const document = ui.state.documentSidebar.visible;
  // Record first: closing a panel re-enters this reconciliation synchronously.
  compactOverlays.set(ui, { right: right && !(document && !previous?.document), document: document && !(right && previous?.document === true) });
  if (right && document) ui.setSidebarVisible(previous?.document ? "document" : "right", false);
}
