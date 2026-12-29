import { MountedFont } from "../text/font";
import { classicFontTargetChoices } from "@quirekit/classic-editor/shared";
import type { Editor } from "@quirekit/core-react";
import { EditorUIColorSplitButton, EditorUIFontSizeField, EditorUIStyleField } from "@quirekit/editor-ui-react";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import type { RibbonProps, TextAppearance } from "./types";

export const faces = ["Arial", "Calibri", "Georgia", "Times New Roman", "Verdana", "Courier New",
  "Noto Sans SC", "Noto Serif SC", "宋体", "黑体", "楷体", "仿宋"];
const levels = [1,2,3,4,5,6] as const;

/** @param value - Computed run size. @returns A size in points or no explicit size. */
function points(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const n = parseFloat(String(value));
  if (!Number.isFinite(n) || n <= 0) return null;
  return String(value).endsWith("px") ? n * 0.75 : n;
}

/** @param editor - Active document. @returns Only the formatting facts used by the ribbon. */
export function readAppearance(editor: Editor): TextAppearance {
  const attrs = editor.getAttributes("textStyle");
  return {
    family: String(attrs.fontFamily ?? attrs.fontFamilyEastAsia ?? attrs.fontFamilyLatin ?? ""),
    points: points(attrs.fontSize), color: String(attrs.color ?? ""), fill: String(attrs.backgroundColor ?? ""),
    style: String(editor.getAttributes("heading").level ?? 0), linked: editor.isActive("link"),
    bullets: editor.isActive("bulletList"), numbers: editor.isActive("orderedList"), quote: editor.isActive("blockquote")
  };
}

/** @param a - Last projection. @param b - Next projection. @returns Whether the toolbar can keep its controls. */
export function sameAppearance(a: TextAppearance,b: TextAppearance) {
  return (Object.keys(a) as (keyof TextAppearance)[]).every(key => a[key] === b[key]);
}

/**
 * @param props - Active product, host font list, selection and toolbar slot.
 * @returns An Editor UI field with the same popup and focus owner as the toolbar.
 */
export function FormatControl({editor, options, en, scope, current, script = 0}: RibbonProps & {
  scope: QuireKitToolbarRendererScope; current: TextAppearance; script?: number;
}) {
  const {value, label} = scope.item;
  const apply = (action: () => boolean) => {
    if (!scope.disabled && !editor.isDestroyed && editor.isEditable && action()) editor.commands.focus();
  };
  if (value === "font" || value === "size") return <ClassicFontField editor={editor} en={en}
    scope={scope} script={script} fontFamilies={options.fontFamilies ?? faces} {...options.mountedFamilies && {mountedFamilies:options.mountedFamilies}} current={current}/>;
  if (value === "style") return <EditorUIStyleField scope={scope} value={current.style}
    items={[{value:"0", label:en ? "Normal" : "正文"},
      ...levels.map(level => ({value:String(level), label:(en ? "Heading " : "标题 ") + level}))]}
    onSelect={id => {
      if (id === "0") apply(() => editor.commands.setNode("paragraph"));
      const level = levels.find(n => String(n) === id);
      if (level) apply(() => editor.commands.setHeading({level}));
    }} />;
  const ink = value === "ink";
  const color = ink ? current.color || "#2563eb" : current.fill || "#fff2a8";
  const commit = (next: string | null) => apply(() => ink
    ? next ? editor.commands.setColor(next) : editor.commands.unsetColor()
    : next ? editor.commands.setBackgroundColor(next) : editor.commands.unsetBackgroundColor());
  return <EditorUIColorSplitButton scope={scope} label={label} actionLabel={(en ? "Apply " : "应用") + label}
    icon={ink ? "textColor" : "fillColor"} color={color} onAction={() => commit(color)} onCommit={commit} />;
}

/** @param props - Installed font sources and inherited values for the active typeface or size field.
 * @returns The same editable field on ribbons and selection toolbars. */
export function ClassicFontField({editor, en, scope, current, script = 0, fontFamilies,mountedFamilies}: {
  editor: Editor; en: boolean; scope: QuireKitToolbarRendererScope; current: Pick<TextAppearance,"family"|"points">;
  script?: number; fontFamilies: readonly string[]; mountedFamilies?: readonly import("@quirekit/classic-editor/shared").ClassicEditorMountedFontFamily[];
}) {
  const {value, label} = scope.item;
  const apply = (action: () => boolean) => {
    if (!scope.disabled && !editor.isDestroyed && editor.isEditable && action()) editor.commands.focus();
  };
  if (value === "font") {
    const locale = en ? "en" : "zh-CN";
    const target = classicFontTargetChoices(locale)[script]!.value;
    return <MountedFont {...{editor,locale,target,label,scope,fontFamilies}} {...mountedFamilies && {mountedFamilies}}
      family={current.family || null} disabled={scope.disabled}/>;
  }
  if (value === "size") return <EditorUIFontSizeField scope={scope} label={label} points={current.points}
    placeholder={en ? "Size" : "字号"} locale={en ? "en" : "zh-CN"}
    onSelect={pt => apply(() => editor.commands.setFontSize(pt + "pt"))} />;
  return null;
}
