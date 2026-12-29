import type { Editor } from "@quirekit/core";
import type { BlockFontTarget } from "../state/types";

/** @param editor - Command owner. @param target - Script slot. @param family - Exact family or empty to inherit. @returns Canonical formatting completion. */
export function setBlockFont(editor: Editor, target: BlockFontTarget, family: string): boolean {
  if (!editor.isEditable || /[;{}<>]/u.test(family)) return false;
  const chain = editor.chain();
  if (target === "eastAsia") return family ? chain.setEastAsiaFontFamily(family).run() : chain.unsetEastAsiaFontFamily().run();
  if (target === "latin") return family ? chain.setLatinFontFamily(family).run() : chain.unsetLatinFontFamily().run();
  if (target === "complexScript") return family ? chain.setComplexScriptFontFamily(family).run() : chain.unsetComplexScriptFontFamily().run();
  return family ? chain.setFontFamily(family).run() : chain.unsetFontFamily().run();
}

/** Scope settings offered alongside font family selection. */
export const blockScriptLabels = { eastAsia: "中文字体", latin: "西文字体", complexScript: "复杂文字字体" } as const;

/**
 * @param editor - Document owner.
 * @param source - State captured when opening the form.
 * @param draft - Script families selected in the dialog.
 * @returns Whether the combined edit was applied to the captured range.
 */
export function setBlockFonts(editor: Editor, source: Editor["state"]["pm"], draft: Record<Exclude<BlockFontTarget, "all">, string | null>) {
  const state = editor.state.pm;
  if (!editor.isEditable || source.doc !== state.doc || !source.selection.eq(state.selection)) return false;
  const chain = editor.chain();
  if (draft.eastAsia) chain.setEastAsiaFontFamily(draft.eastAsia); else chain.unsetEastAsiaFontFamily();
  if (draft.latin) chain.setLatinFontFamily(draft.latin); else chain.unsetLatinFontFamily();
  if (draft.complexScript) chain.setComplexScriptFontFamily(draft.complexScript); else chain.unsetComplexScriptFontFamily();
  return chain.run();
}
