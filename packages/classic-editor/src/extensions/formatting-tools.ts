import { Formatting } from "@quirekit/extensions";
import { clearFormattingAction, clearFormattingMenu, formatPainterAction } from "./formatting/actions";
import { getBuiltinClassicEditorText } from "../localization";
import type { ClassicEditorActionContextMenuItemContribution } from "../types";
import { createClassicEditorRibbonAction, createClassicEditorSelectionPopupAction } from "./surfaces";

/** Shared formatting behavior with Classic Home ribbon contributions. */
export const ClassicEditorFormattingTools = Formatting.extend({
  /** @returns Painter cancellation plus Word's reset shortcuts, which keep styles. */
  addKeyboardShortcuts() {
    return {
      Escape: ({ commands }) => commands.cancelFormatPainter(),
      "Ctrl-Space": ({ commands }) => commands.resetCharacterFormatting(),
      "Ctrl-q": ({ commands }) => commands.resetParagraphFormatting()
    };
  },

  /** @returns The same formatting actions in the supporting selection row. */
  addSelectionPopupItems() {
    return [
      ...[formatPainterAction, clearFormattingAction].map(action => ({
        ...createClassicEditorSelectionPopupAction(`selection.${action.id}`, action),
        placement: "secondary" as const
      })),
      ...clearFormattingMenu.slice(1).map(({action}) => ({
        ...createClassicEditorSelectionPopupAction(`selection.${action.id}`, action),
        placement: "overflow" as const,
        submenu: getBuiltinClassicEditorText("clearFormatting")
      }))
    ];
  },

  /** @returns The clear-formatting family as one text context-menu submenu. */
  addContextMenuItems() {
    return clearFormattingMenu.map(({ action, label, shortcut }, index) => ({
      kind: "context-menu-item" as const,
      id: `context.${action.id}`,
      role: "fallback" as const,
      section: "format",
      order: 300 + index,
      label,
      icon: action.icon,
      shortcut,
      submenu: getBuiltinClassicEditorText("clearFormatting"),
      action
    })) satisfies readonly ClassicEditorActionContextMenuItemContribution[];
  },

  /**
   * Creates the two leading Home formatting controls.
   *
   * @returns Format-painter and clear-formatting ribbon actions.
   */
  addRibbonItems() {
    return [
      // On a phone these join the Text panel while undo and redo stay in the top bar.
      { ...createClassicEditorRibbonAction("ribbon.format-painter", "home-history", formatPainterAction), mobile: "text" },
      { ...createClassicEditorRibbonAction("ribbon.clear-formatting", "home-history", clearFormattingAction), mobile: "text" }
    ];
  }
});
