import { executeTextTool, type Editor } from "@quirekit/core-react";
import { textTools } from "@quirekit/editor-ui-react";
import type { QuireKitToolbarEntry } from "@quirekit/ui-react";
import type { TextAppearance } from "./types";

/** @param value - Slot identity. @param label - Accessible name. @returns A field with a managed popup. */
function field(value: string, label: string): QuireKitToolbarEntry {
  return {value, label, kind:"custom"};
}

/**
 * @param start - Available history operations.
 * @param marks - Installed text tools.
 * @param current - Selected paragraph and marks.
 * @param en - English locale.
 * @param narrow - Put direct text actions before fields that need a wider surface.
 * @returns Grouped formatting controls in document editing order.
 */
export function homeTools(start: readonly QuireKitToolbarEntry[], marks: readonly QuireKitToolbarEntry[],
  current: TextAppearance, en: boolean, narrow: boolean): QuireKitToolbarEntry[] {
  return [
    ...start, ...narrow ? marks : [],
    {value:"clear",label:en ? "Clear formatting" : "清除格式",icon:"clearFormatting"},
    {value:"type-group",label:"",kind:"separator"},
    field("font", en ? "Font" : "字体"), field("size", en ? "Font size" : "字号"),
    ...narrow ? [] : marks, field("fill",en ? "Text shading" : "文字底纹"), field("ink",en ? "Font color" : "字体颜色"),
    {value:"block-group",label:"",kind:"separator"},
    field("style",en ? "Paragraph style" : "段落样式"),
    {value:"bullets",label:en ? "Bulleted list" : "项目符号",kind:"toggle",icon:"listBullet",pressed:current.bullets},
    {value:"numbers",label:en ? "Numbered list" : "编号",kind:"toggle",icon:"listNumbered",pressed:current.numbers},
    {value:"quote",label:en ? "Block quote" : "引用",kind:"toggle",icon:"textQuote",pressed:current.quote},
    {value:"link",label:en ? "Link" : "链接",icon:"link",kind:"toggle",pressed:current.linked},
    {value:"search",label:en ? "Find and replace" : "查找替换",icon:"search"}
  ];
}

/** @param en - English locale. @param linked - Existing link. @returns Insertions supported by the installed kit. */
export function insertTools(en: boolean, linked: boolean): QuireKitToolbarEntry[] {
  return [
    {value:"link",icon:"link",label:en ? "Link" : "链接"},
    {value:"unlink",icon:"linkOff",label:en ? "Remove link" : "取消链接",disabled:!linked},
    {value:"symbols",icon:"omega",label:en ? "Symbol" : "符号"},
    {value:"line",icon:"minus",label:en ? "Horizontal rule" : "分隔线"},
    {value:"break",icon:"wrapText",label:en ? "Line break" : "换行符"},
    {value:"date",icon:"calendar",label:en ? "Date" : "日期"},
    {value:"code",icon:"code",label:en ? "Code block" : "代码块"},
  ].map(item => ({...item,text:item.label}));
}

/**
 * @param editor - Live command authority.
 * @param value - Intent accepted by the toolbar.
 * @param en - Language of inserted dates.
 */
export function perform(editor: Editor, value: string, en: boolean): void {
  if (editor.isDestroyed || !editor.isEditable) return;
  if (textTools.some(tool => tool.value === value)) { executeTextTool(editor, value); return; }
  const commands = editor.commands;
  switch (value) {
    case "undo": commands.undo(); break;
    case "redo": commands.redo(); break;
    case "clear": commands.unsetAllMarks(); break;
    case "bullets": commands.toggleBulletList(); break;
    case "numbers": commands.toggleOrderedList(); break;
    case "quote": commands.toggleBlockquote(); break;
    case "line": commands.setHorizontalRule(); break;
    case "break": commands.setHardBreak(); break;
    case "code": commands.toggleCodeBlock(); break;
    case "date": commands.insertContent(new Date().toLocaleDateString(en ? "en" : "zh-CN")); break;
    case "unlink": commands.unsetLink(); break;
    default: return;
  }
  editor.commands.focus();
}
