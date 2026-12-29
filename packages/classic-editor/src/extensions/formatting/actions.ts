import { readFormatPainterState } from "@quirekit/extensions";
import { readHighlighterPenState } from "@quirekit/extension-text-style";
import { getBuiltinClassicEditorText } from "../../localization";
import type { ClassicClearFormattingItem, ClassicFormattingCommand } from "./types";

/** WPS-style format-painter action placed beside history controls. */
export const formatPainterAction: ClassicFormattingCommand = {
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
export const clearFormattingAction: ClassicFormattingCommand = {
  id: "format.clear-formatting",
  label: getBuiltinClassicEditorText("clearFormatting"),
  icon: "clearFormatting",
  group: "history",
  order: 114,
  run: ({ editor }) => editor.commands.clearFormatting(),
  canExecute: ({ editor }) => editor.isEditable && editor.can().clearFormatting()
};

/** Word ResetChar: drops direct character formatting and keeps styles. */
const resetCharacterFormattingAction: ClassicFormattingCommand = {
  id: "format.reset-character-formatting",
  label: { "zh-CN": "清除字符格式", en: "Clear character formatting" },
  icon: "clearFormatting",
  group: "history",
  order: 114.1,
  run: ({ editor }) => editor.commands.resetCharacterFormatting(),
  canExecute: ({ editor }) => editor.isEditable && editor.can().resetCharacterFormatting()
};

/** Word ResetPara: drops direct paragraph formatting and keeps the paragraph style. */
const resetParagraphFormattingAction: ClassicFormattingCommand = {
  id: "format.reset-paragraph-formatting",
  label: { "zh-CN": "清除段落格式", en: "Clear paragraph formatting" },
  icon: "clearFormatting",
  group: "history",
  order: 114.2,
  run: ({ editor }) => editor.commands.resetParagraphFormatting(),
  canExecute: ({ editor }) => editor.isEditable && editor.can().resetParagraphFormatting()
};

/** Clear-formatting family shown together in the text context menu. */
export const clearFormattingMenu: readonly ClassicClearFormattingItem[] = [
  { action: clearFormattingAction, label: { "zh-CN": "清除所有格式", en: "Clear all formatting" } },
  { action: resetCharacterFormattingAction, label: resetCharacterFormattingAction.label, shortcut: { "zh-CN": "Ctrl+空格", en: "Ctrl+Space" } },
  { action: resetParagraphFormattingAction, label: resetParagraphFormattingAction.label, shortcut: "Ctrl+Q" }
];
