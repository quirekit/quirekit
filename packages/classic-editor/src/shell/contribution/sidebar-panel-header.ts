import { panelCloseClass } from "@quirekit/ui/shared";
import { resolveClassicEditorIcon } from "../../icons";
import {
  getBuiltinClassicEditorText,
  resolveBuiltinClassicEditorMessage,
  resolveClassicEditorText
} from "../../localization";
import type {
  ClassicEditorRenderContext,
  ClassicEditorSidebarPanelContribution,
  ClassicEditorSidebarSide
} from "../../types";

/** Product-owned header chrome shared by standard sidebar panels. */
export interface ClassicEditorSidebarPanelHeader {
  /** Header container inserted before extension-owned content. */
  readonly element: HTMLElement;
  /** Accessible visible panel title. */
  readonly heading: HTMLHeadingElement;
  /** Collapse action of a left panel, or close action of a right panel. */
  readonly closeButton: HTMLButtonElement | null;
}

/**
 * Creates product-owned title and dismiss chrome for one sidebar panel.
 *
 * @param context - Current mounted product context.
 * @param panel - Active sidebar contribution.
 * @returns Header DOM retained with mounted panel content.
 */
export function createSidebarPanelHeader(
  context: ClassicEditorRenderContext,
  panel: ClassicEditorSidebarPanelContribution
): ClassicEditorSidebarPanelHeader {
  const element = context.ownerDocument.createElement("header");
  const heading = context.ownerDocument.createElement("h2");
  element.className = "qk-classic-editor__sidebar-panel-header";
  element.append(heading);
  const closeButton = createSidebarCloseButton(context, panel.side);
  if (closeButton !== null) element.append(closeButton);
  return { element, heading, closeButton };
}

/**
 * Refreshes locale and presentation without remounting feature content.
 *
 * @param section - Product-owned sidebar section.
 * @param header - Retained header chrome.
 * @param panel - Active sidebar contribution.
 * @param context - Latest mounted product context.
 */
export function updateSidebarPanelHeader(
  section: HTMLElement,
  header: ClassicEditorSidebarPanelHeader,
  panel: ClassicEditorSidebarPanelContribution,
  context: ClassicEditorRenderContext
): void {
  const presentation = panel.presentation ?? "default";
  section.dataset.presentation = presentation;
  header.element.hidden = presentation === "bare";
  header.heading.hidden = presentation === "bare";
  const title = resolveClassicEditorText(panel.label, context.locale);
  header.heading.textContent = title;
  // A left panel returns from the workspace reveal button, so its action reads as collapse.
  header.closeButton?.setAttribute("aria-label", panel.side === "left"
    ? resolveBuiltinClassicEditorMessage(context.locale, "hideSidebarPanel", { panel: title })
    : resolveClassicEditorText(getBuiltinClassicEditorText("close"), context.locale));
}

/**
 * Creates the common dismiss action owned by standard sidebar panels.
 *
 * @param context - Current mounted product context.
 * @param side - Sidebar whose retained content is being dismissed; the left one collapses.
 * @returns Accessible icon button bound to the sidebar controller.
 */
function createSidebarCloseButton(
  context: ClassicEditorRenderContext,
  side: ClassicEditorSidebarSide
): HTMLButtonElement {
  const button = context.ownerDocument.createElement("button");
  const icon = context.ownerDocument.createElement("span");
  button.type = "button";
  button.className = panelCloseClass;
  icon.className = "qk-icon qk-icon--16";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = resolveClassicEditorIcon(side === "left" ? "panelLeftClose" : "close") ?? "";
  button.append(icon);
  button.addEventListener("click", () => context.ui.closeSidebar(side));
  return button;
}
