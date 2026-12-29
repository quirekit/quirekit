import type { ClassicEditorLocale } from "@classic/types";

/** @param locale - Current inspector language. @returns Labels for the character-level grid override. */
export function classicTextGridLabels(locale: ClassicEditorLocale) {
  const en = locale === "en";
  return {
    title:en ? "Character grid" : "字符网格",
    label:en ? "Use character grid for selected text" : "文字参与字符网格",
    description:en ? "Applies when the section has a character grid. In strict mode, excluded text still occupies whole cells as a block."
      : "在页面启用字符网格时生效。严格网格中，关闭后文字仍作为整体占格。",
    restore:en ? "Restore character grid from style" : "恢复样式的字符网格设置"
  };
}
