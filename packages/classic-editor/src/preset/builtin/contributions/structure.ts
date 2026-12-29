import { documentSearchText } from "@quirekit/editor-ui/controls";
import type { ClassicEditorBilingualText, ClassicEditorRibbonGroupContribution, ClassicEditorRibbonTabContribution } from "../../../types";
import { getBuiltinClassicEditorText, type BuiltinClassicEditorMessageKey } from "../../../localization/messages";

// Keep inferred tab and group labels on the shared contract in declaration output.
const copy: (key: BuiltinClassicEditorMessageKey) => ClassicEditorBilingualText = getBuiltinClassicEditorText;

/** Tab identifiers, order and copy are independent of the mounted framework. */
export const classicTabs = [
  { kind: "ribbon-tab", id: "home", label: copy("home"), order: 100 },
  { kind: "ribbon-tab", id: "insert", label: copy("insert"), order: 200 },
  { kind: "ribbon-tab", id: "view", label: copy("view"), order: 300 }
] as const satisfies readonly ClassicEditorRibbonTabContribution[];

/** The owning extension decides whether to contribute each group. */
export const classicGroups = {
  history: { kind: "ribbon-group", id: "home-history", tabId: "home", label: copy("history"), mobile: "history", order: 110 },
  text: { kind: "ribbon-group", id: "home-format", tabId: "home", label: copy("text"), mobile: "text", mobileOrder: 100, order: 120 },
  editing: { kind: "ribbon-group", id: "home-editing", tabId: "home", label: documentSearchText.group, order: 190 },
  // Pictures, tables and links come before page structure on a phone.
  content: { kind: "ribbon-group", id: "insert-content", tabId: "insert", label: copy("insert"), mobileOrder: 190, order: 210 },
  graphics: { kind: "ribbon-group", id: "insert-graphics", tabId: "insert", label: copy("graphics"), icon: "pencilRuler", presentation: "menu", order: 225 },
  panels: { kind: "ribbon-group", id: "view-panels", tabId: "view", label: copy("panels"), order: 310 }
} as const satisfies Record<string, ClassicEditorRibbonGroupContribution>;
