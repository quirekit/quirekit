import type { Editor } from "@quirekit/core";
import type { BlockParagraphField } from "../../paragraph/types";
import type { BlockFormattingState } from "../state/types";

/** Numeric controls in both paragraph panels. */
export const blockParagraphFields = [
  { field: "start", label: "左侧缩进（px）", min: 0 }, { field: "end", label: "右侧缩进（px）", min: 0 },
  { field: "firstLine", label: "首行缩进（px，负值为悬挂）", min: -1000 * 4 / 3 },
  { field: "line", label: "行距（倍）", min: 0.5 },
  { field: "before", label: "段前间距（px）", min: 0 }, { field: "after", label: "段后间距（px）", min: 0 }
] as const;
/** @param format - Current control values. @param field - Paragraph dimension. @returns Display value in CSS pixels, or the unitless line multiplier. */
export function blockParagraphInput(format: BlockFormattingState, field: Exclude<BlockParagraphField, "alignment">): string {
  const value = format.paragraph?.[field];
  return value == null ? "" : String(Number((Number(value) * (field === "line" ? 1 : 4 / 3)).toFixed(3)));
}

/**
 * @param editor - Command owner.
 * @param source - State captured when the panel opened.
 * @param changed - Edited keys only, preserving inherited values.
 * @param draft - Current display-unit values.
 * @returns A localized message key for a rejected edit.
 */
export function applyBlockParagraph(editor: Editor, source: Editor["state"]["pm"],
  changed: ReadonlySet<BlockParagraphField>, draft: Readonly<Record<string,string>>): string | undefined {
  if (!editor.isEditable || editor.state.doc !== source.doc || !editor.state.pm.selection.eq(source.selection)) return "选区已变化，请重新打开段落设置";
  if (blockParagraphFields.some(({ field, min }) => changed.has(field) && (!draft[field]?.trim() || !Number.isFinite(Number(draft[field])) || Number(draft[field]) < min || Number(draft[field]) > (field === "line" ? 10 : 1000 * 4 / 3)))) return "请填写有效数值";
  const chain = editor.chain().closeHistory();
  // Convert only edited UI lengths; the canonical point contract and existing documents stay stable.
  for (const field of changed) chain.setBlockParagraph({ field, value: Number(draft[field]) * (field === "line" ? 1 : 3 / 4) });
  if (changed.size) chain.run();
  return undefined;
}
