import type { Editor } from "@quirekit/core";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { horizontalRulePresets, type HorizontalRuleStyleInput } from "@quirekit/extension-horizontal-rule";
import { changeBlockRule } from "../../rule/commands";
import type { BlockRuleTarget } from "../../rule/types";
import { blockRulePresetLabels as labels } from "../../rule/presets";
import { localizeBlockEntries, translateBlockText } from "../../localization/text";
import type { BlockSelectionTarget } from "./types";

/** @param target - Exact selected divider. @param locale - Active interface language. @returns Separator style and sizing menus. */
function ruleItems(target: BlockRuleTarget, locale: string): readonly QuireKitToolbarEntry[] {
  const t = (key: string, values: {value: number}) => translateBlockText(locale, key, values);
  return [
    { value: "style", label: "分隔线样式", text: "样式", icon: "horizontalRule", kind: "menu", trigger: "disclosure",
      items: horizontalRulePresets.map(preset => ({ value: `preset:${preset.id}`, label: labels[preset.id] ?? preset.label })) },
    { value: "thickness", label: "分隔线粗细", text: t("{value} 磅", { value: target.node.attrs.thicknessPt ?? 1.5 }), kind: "menu", trigger: "disclosure",
      items: [0.25, 0.75, 1.5, 3, 4.5, 6].map(value => ({ value: `thickness:${value}`, label: t("{value} 磅", { value }) })) },
    { value: "width", label: "分隔线宽度", text: `${target.node.attrs.widthPercent ?? 100}%`, kind: "menu", trigger: "disclosure",
      items: [25, 50, 75, 100].map(value => ({ value: `width:${value}`, label: `${value}%` })) },
    { value: "alignment", label: "分隔线对齐", icon: "alignCenter", kind: "menu", trigger: "disclosure", items: [
      { value: "align:left", label: "左对齐", icon: "alignLeft" }, { value: "align:center", label: "居中", icon: "alignCenter" }, { value: "align:right", label: "右对齐", icon: "alignRight" }
    ] },
    { value: "color", label: "分隔线颜色", icon: "textColor", iconAccentColor: target.node.attrs.color, kind: "custom", renderer: "color", popup: "dialog" },
    { value: "delete", label: "删除分隔线", icon: "trash" }
  ];
}

/** @param target - Selected footnote or divider. @param locale - Active interface language. @returns Localized commands. */
export function blockSelectionItems(target: BlockSelectionTarget, locale: string): readonly QuireKitToolbarEntry[] {
  const reference = target.node.type.name === "footnoteReference";
  const items: readonly QuireKitToolbarEntry[] = target.node.type.name === "horizontalRule" ? ruleItems(target, locale) : [
    { value: "navigate", label: reference ? "查看脚注" : "返回脚注引用", icon: reference ? "arrowDownRight" : "arrowUpLeft" },
    { value: "delete", label: "删除脚注及引用", icon: "trash" }
  ];
  return localizeBlockEntries(locale, items);
}

/** @param editor - Document owner. @param target - Target retained at menu opening. @param value - Command or preset ID. */
export function executeBlockRule(editor: Editor, target: BlockRuleTarget, value: string): void {
  let style: HorizontalRuleStyleInput | null;
  if (value === "delete") style = null;
  else if (value.startsWith("preset:")) { const preset = horizontalRulePresets.find(item => item.id === value.slice(7)); if (!preset) return; style = preset.style; }
  else if (value.startsWith("thickness:")) style = { thicknessPt: Number(value.slice(10)) };
  else if (value.startsWith("width:")) style = { widthPercent: Number(value.slice(6)) };
  else if (value.startsWith("align:")) style = { alignment: value.slice(6) as "left" | "center" | "right" };
  else return;
  changeBlockRule(editor, target, style);
}
