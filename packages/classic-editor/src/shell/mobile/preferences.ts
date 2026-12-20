import type { ClassicEditorContribution, ClassicEditorUiController } from "../../types";
import type { ClassicMobileDesktopPreferences } from "./types";

// UI ownership survives theme/locale Shell replacement. Primitive preferences
// must not keep an editor, document, or semantic snapshot alive through this map.
const desktopPreferences = new WeakMap<ClassicEditorUiController, ClassicMobileDesktopPreferences>();

/**
 * Applies a breakpoint transition once per UI owner, including Shell remounts.
 * @param ui - Instance-owned UI state, independent from the current Shell.
 * @param compact - Whether the current host requires mobile presentation.
 * @param contributions - Panels that manage their own transition between compact and desktop.
 */
export function reconcileClassicMobilePreferences(
  ui: ClassicEditorUiController, compact: boolean, contributions: readonly ClassicEditorContribution[] = []
): void {
  const saved = desktopPreferences.get(ui);
  if (compact === !!saved) return;
  // Only inspect the active panel on a breakpoint transition, never on ordinary editor updates.
  const right = ui.state.rightSidebar;
  const preserve = contributions.some(item => item.kind === "sidebar-panel" && item.id === right.activePanelId && item.preserveOnResize);
  if (!saved) {
    const state = ui.state;
    desktopPreferences.set(ui, {
      zoom: state.zoom, zoomMode: state.zoomMode,
      leftVisible: state.leftSidebar.visible, rightVisible: state.rightSidebar.visible
    });
    // Record the transition before synchronous UI subscribers re-enter it.
    ui.setSidebarVisible("left", false);
    if (!preserve) ui.setSidebarVisible("right", false);
    ui.setZoomMode("fit-content");
    return;
  }
  desktopPreferences.delete(ui);
  ui.setSidebarVisible("left", saved.leftVisible);
  if (!preserve) ui.setSidebarVisible("right", saved.rightVisible);
  ui.setZoom(saved.zoom);
  ui.setZoomMode(saved.zoomMode);
}
