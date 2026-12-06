import {
  Formatting,
  readFormatPainterState
} from "@quirekit/extensions";
import { readHighlighterPenState } from "@quirekit/extension-text-style";
import { getBuiltinClassicEditorText } from "../localization";
import type { ClassicEditorActionContextMenuItemContribution, ClassicEditorActionDefinition } from "../types";
import { createClassicEditorRibbonAction, createClassicEditorSelectionPopupAction } from "./surfaces";

/** WPS-style format-painter action placed beside history controls. */
const formatPainterAction: ClassicEditorActionDefinition = {
  id: "format.format-painter",
  label: getBuiltinClassicEditorText("formatPainter"),
  icon: "formatPainter",
  group: "history",
  order: 113,
  // Only one brush tool owns selection gestures, so arming the painter stops the highlighter pen.
  run: ({ editor }) => {
    if (readHighlighterPenState(editor.state).active) editor.commands.stopHighlighterPen();
    return editor.commands.toggleFormatPainter();
  },
  canExecute: ({ editor }) => editor.isEditable && editor.can().toggleFormatPainter(),
  isActive: ({ editor }) => readFormatPainterState(editor.state).mode !== "off"
};

/** Unified clear-formatting action placed beside the format painter. */
const clearFormattingAction: ClassicEditorActionDefinition = {
  id: "format.clear-formatting",
  label: getBuiltinClassicEditorText("clearFormatting"),
  icon: "clearFormatting",
  group: "history",
  order: 114,
  run: ({ editor }) => editor.commands.clearFormatting(),
  canExecute: ({ editor }) => editor.isEditable && editor.can().clearFormatting()
};

/** Word ResetChar: drops direct character formatting and keeps styles. */
const resetCharacterFormattingAction: ClassicEditorActionDefinition = {
  id: "format.reset-character-formatting",
  label: { "zh-CN": "清除字符格式", en: "Clear character formatting" },
  icon: "clearFormatting",
  group: "history",
  order: 114.1,
  run: ({ editor }) => editor.commands.resetCharacterFormatting(),
  canExecute: ({ editor }) => editor.isEditable && editor.can().resetCharacterFormatting()
};

/** Word ResetPara: drops direct paragraph formatting and keeps the paragraph style. */
const resetParagraphFormattingAction: ClassicEditorActionDefinition = {
  id: "format.reset-paragraph-formatting",
  label: { "zh-CN": "清除段落格式", en: "Clear paragraph formatting" },
  icon: "clearFormatting",
  group: "history",
  order: 114.2,
  run: ({ editor }) => editor.commands.resetParagraphFormatting(),
  canExecute: ({ editor }) => editor.isEditable && editor.can().resetParagraphFormatting()
};

/** Clear-formatting family shown together in the text context menu. */
const clearFormattingMenu = [
  { action: clearFormattingAction, label: { "zh-CN": "清除所有格式", en: "Clear all formatting" }, shortcut: undefined },
  { action: resetCharacterFormattingAction, label: resetCharacterFormattingAction.label, shortcut: { "zh-CN": "Ctrl+空格", en: "Ctrl+Space" } },
  { action: resetParagraphFormattingAction, label: resetParagraphFormattingAction.label, shortcut: "Ctrl+Q" }
] as const;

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
      ...[resetCharacterFormattingAction, resetParagraphFormattingAction].map(action => ({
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
