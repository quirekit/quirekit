import type {
  ClassicEditorMountedRenderable,
  ClassicEditorRenderContext,
  ClassicEditorSidebarPanelContribution,
  ClassicEditorSidebarSide
} from "../../types";
import { appendRenderedValue, isMountedRenderable } from "./utils";
import type { ClassicEditorShellRegions } from "../types";
import {
  createSidebarPanelHeader,
  updateSidebarPanelHeader,
  type ClassicEditorSidebarPanelHeader
} from "./sidebar-panel-header";
import { honorSidebarPanelFocus } from "./sidebar-panel-focus";
import { classicEditorSidebarKey } from "../../runtime/ui/state";

/** One interactive panel retained inside a stable sidebar host. */
interface RetainedClassicEditorSidebarPanel {
  /** Stable contribution id used to reconcile later refreshes. */
  readonly id: string;
  /** Product-owned section whose presentation follows the active contribution. */
  readonly section: HTMLElement;
  /** Product-owned title and close chrome. */
  readonly header: ClassicEditorSidebarPanelHeader;
  /** Extension-owned mounted content lifecycle. */
  readonly controller: ClassicEditorMountedRenderable;
}

const retainedSidebarPanels = new WeakMap<
  HTMLElement,
  RetainedClassicEditorSidebarPanel
>();

/**
 * Renders the panels of the three sidebar places.
 *
 * The left and right places are docked at the window edges. The document place
 * stands beside the paper inside the workspace scroller. Each keeps its own
 * mounted panel while hidden, so opening one never discards another's drafts.
 * Compact chrome shows one overlay, so there the document panel uses the right host.
 *
 * @param elements - Product shell elements.
 * @param panels - Sidebar panel contributions.
 * @param context - Mounted product context.
 */
export function renderSidebars(
  elements: ClassicEditorShellRegions,
  panels: readonly ClassicEditorSidebarPanelContribution[],
  context: ClassicEditorRenderContext
): void {
  const { state } = context.ui;
  const find = (side: ClassicEditorSidebarSide) => panels.find(panel =>
    panel.side === side && state[classicEditorSidebarKey(side)].activePanelId === panel.id);
  const rightPanel = find("right");
  const documentPanel = find("document");
  const compact = elements.root.dataset.layout === "compact";
  const documentVisible = state.documentSidebar.visible && documentPanel !== undefined;
  const rightVisible = state.rightSidebar.visible && rightPanel !== undefined;
  // Compact chrome has a single overlay; the document panel takes it while visible.
  const documentHost = compact && documentVisible ? elements.rightSidebar : elements.documentSidebar;
  const otherHost = documentHost === elements.rightSidebar ? elements.documentSidebar : elements.rightSidebar;
  // Retain the actual panel subtree across breakpoints, including input drafts
  // and subscriptions; only its host changes between the paper and the overlay.
  const retained = retainedSidebarPanels.get(otherHost);
  if (retained && retained.id === documentPanel?.id) {
    destroyRetainedSidebarPanel(documentHost);
    placeSidebarSection(documentHost, retained.section);
    retainedSidebarPanels.delete(otherHost);
    retainedSidebarPanels.set(documentHost, retained);
  }
  renderSidebar(elements.leftSidebar, find("left"), context);
  renderSidebar(documentHost, documentPanel, context);
  if (documentHost === elements.documentSidebar) renderSidebar(elements.rightSidebar, rightPanel, context);
  else renderSidebar(elements.documentSidebar, undefined, context);
  elements.documentSidebar.hidden = compact || !documentVisible;
  elements.rightSidebar.hidden = documentHost === elements.rightSidebar ? false : !rightVisible;
  honorSidebarPanelFocus(elements.root, "left", retainedSidebarPanels.get(elements.leftSidebar)?.section, context);
  honorSidebarPanelFocus(elements.root, "right", rightVisible && documentHost !== elements.rightSidebar
    ? retainedSidebarPanels.get(elements.rightSidebar)?.section : undefined, context);
  honorSidebarPanelFocus(elements.root, "document", documentVisible ? retainedSidebarPanels.get(documentHost)?.section : undefined, context);
}


/**
 * Releases mounted sidebar contribution content before replacement or teardown.
 *
 * @param elements - Product shell regions that own the sidebar hosts.
 */
export function destroyRenderedSidebars(
  elements: Pick<
    ClassicEditorShellRegions,
    "documentSidebar" | "leftSidebar" | "rightSidebar"
  >
): void {
  destroyRetainedSidebarPanel(elements.leftSidebar);
  destroyRetainedSidebarPanel(elements.rightSidebar);
  destroyRetainedSidebarPanel(elements.documentSidebar);
  placeSidebarSection(elements.leftSidebar);
  placeSidebarSection(elements.rightSidebar);
  placeSidebarSection(elements.documentSidebar);
}

/**
 * Replaces the panel section of a host, keeping the shell's own chrome in it,
 * such as the outline's resize divider, after the panel in reading order.
 *
 * @param host - Stable product-owned sidebar host.
 * @param section - Panel section to show; omitted to leave the host without one.
 */
function placeSidebarSection(host: HTMLElement, section?: HTMLElement): void {
  for (const child of [...host.children]) {
    if (child !== section && child.classList.contains("qk-classic-editor__sidebar-panel")) child.remove();
  }
  if (section === undefined) return;
  const chrome = [...host.children].find(child => !child.classList.contains("qk-classic-editor__sidebar-panel"));
  if (section.parentElement !== host || section.nextElementSibling !== (chrome ?? null)) host.insertBefore(section, chrome ?? null);
}

/**
 * Reconciles one side without invalidating an in-flight event target.
 *
 * @param host - Stable product-owned sidebar host.
 * @param panel - Currently selected applicable panel, if any.
 * @param context - Latest mounted product context.
 */
function renderSidebar(
  host: HTMLElement,
  panel: ClassicEditorSidebarPanelContribution | undefined,
  context: ClassicEditorRenderContext
): void {
  const retained = retainedSidebarPanels.get(host);
  if (retained !== undefined && retained.id === panel?.id) {
    updateSidebarPanelHeader(retained.section, retained.header, panel, context);
    retained.controller.update?.(context);
    return;
  }

  // A changed owner ends the old lifecycle before the host accepts replacement DOM.
  destroyRetainedSidebarPanel(host);
  placeSidebarSection(host);
  if (panel === undefined) return;

  const section = context.ownerDocument.createElement("section");
  const header = createSidebarPanelHeader(context, panel);
  section.className = "qk-classic-editor__sidebar-panel";
  updateSidebarPanelHeader(section, header, panel, context);
  section.append(header.element);
  const value = panel.render(context);
  appendRenderedValue(section, value);
  placeSidebarSection(host, section);
  if (isMountedRenderable(value)) {
    retainedSidebarPanels.set(host, {
      id: panel.id,
      section,
      header,
      controller: value
    });
  }
}

/**
 * Ends one retained panel lifecycle at most once.
 *
 * @param host - Sidebar host whose mounted controller should be released.
 */
function destroyRetainedSidebarPanel(host: HTMLElement): void {
  const retained = retainedSidebarPanels.get(host);
  if (retained === undefined) return;
  retainedSidebarPanels.delete(host);
  retained.controller.destroy();
}
