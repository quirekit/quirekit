import { classicPropertiesMenu } from "../../../shell/product/files";
import { classicGroups, classicTabs } from "./structure";
import { getBuiltinClassicEditorText } from "@classic/localization";
import type {
  ClassicEditorActionDefinition,
  ClassicEditorContribution
} from "@classic/types";
import { createClassicEditorRibbonAction } from "../../../extensions/surfaces";
import { builtinClassicEditorPanelIds } from "../ids";

const copy = getBuiltinClassicEditorText;
const toggleOutlineAction: ClassicEditorActionDefinition = {
  id: "view.toggle-outline",
  label: copy("outline"),
  icon: "documentOutline",
  order: 311,
  canExecute: () => true,
  isActive: ({ ui }) => ui.state.leftSidebar.visible,
  run: ({ ui }) => {
    ui.toggleSidebar("left");
    return true;
  }
};
const openDocumentPropertiesAction: ClassicEditorActionDefinition = {
  id: "view.open-document-properties",
  label: copy("documentProperties"),
  icon: "circleInfo",
  order: 312,
  canExecute: () => true,
  isActive: ({ ui }) => ui.state.rightSidebar.visible
    && ui.state.rightSidebar.activePanelId
      === builtinClassicEditorPanelIds.documentProperties,
  run: ({ ui }) => {
    ui.openSidebarPanel("right", builtinClassicEditorPanelIds.documentProperties);
    return true;
  }
};
const toggleRulerAction: ClassicEditorActionDefinition = {
  id: "view.toggle-ruler",
  label: copy("ruler"),
  icon: "ruler",
  order: 313,
  canExecute: () => true,
  isActive: ({ ui }) => ui.state.rulerVisible,
  run: ({ ui }) => {
    ui.setRulerVisible(!ui.state.rulerVisible);
    return true;
  }
};

const toggleInvisibleCharactersAction: ClassicEditorActionDefinition = {
  id: "view.toggle-invisible-characters",
  label: copy("invisibleCharacters"),
  icon: "paragraph",
  order: 314,
  canExecute: () => true,
  isActive: ({ ui }) => ui.state.invisibleCharactersVisible,
  run: ({ ui }) => {
    ui.setInvisibleCharactersVisible(!ui.state.invisibleCharactersVisible);
    return true;
  }
};

const toggleHiddenTextAction: ClassicEditorActionDefinition = {
  id: "view.toggle-hidden-text",
  label: copy("hiddenText"),
  icon: "eye",
  order: 315,
  canExecute: () => true,
  isActive: ({ ui }) => ui.state.hiddenTextVisible,
  run: ({ ui }) => {
    ui.setHiddenTextVisible(!ui.state.hiddenTextVisible);
    return true;
  }
};

/** Built-in ribbon tabs, groups, and compact command controls. */
export const builtinClassicEditorRibbonContributions:
readonly ClassicEditorContribution[] = Object.freeze([
  { ...createClassicEditorRibbonAction("ribbon.hidden-text", "view-panels", toggleHiddenTextAction),
    presentation: "icon-label", interaction: "toggle" },
  { ...createClassicEditorRibbonAction("ribbon.invisible-characters", "view-panels", toggleInvisibleCharactersAction),
    presentation: "icon-label", interaction: "toggle" },
  { kind: "menu-item", id: "menu.document-properties", mobile: false, label: copy(classicPropertiesMenu.label),
    icon: classicPropertiesMenu.icon, order: classicPropertiesMenu.order, action: openDocumentPropertiesAction },
  ...classicTabs,
  classicGroups.history,
  classicGroups.content,
  classicGroups.graphics,
  classicGroups.panels,
  { interaction: "disclosure", presentation: "icon-label", ...createClassicEditorRibbonAction(
    "ribbon.outline",
    "view-panels",
    toggleOutlineAction
  ) },
  { interaction: "disclosure", presentation: "icon-label", ...createClassicEditorRibbonAction(
    "ribbon.properties",
    "view-panels",
    openDocumentPropertiesAction
  ) },
  {
    ...createClassicEditorRibbonAction("ribbon.ruler", "view-panels", toggleRulerAction),
    presentation: "icon-label",
    interaction: "toggle",
    when: ({ instance }) => instance.registry.contributions.some(contribution => contribution.kind === "ruler")
  }
]);
