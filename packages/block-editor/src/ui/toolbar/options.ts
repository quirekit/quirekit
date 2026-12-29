import { createEditorFontSizeOptions } from "@quirekit/editor-ui/formatting";

/** Explicit family names; browser fallback remains visible when a family is not installed. */
export const blockFontChoices = [
  { value: "font:default", label: "默认字体" },
  ...["Arial", "Calibri", "Times New Roman", "Georgia", "Verdana", "Courier New", "Noto Sans SC", "Noto Serif SC", "PingFang SC", "Songti SC", "SimSun", "SimHei", "Microsoft YaHei", "KaiTi", "FangSong", "serif", "sans-serif", "monospace"].map(family => ({ value: `font:${family}`, label: family, family }))
];

/** Script-specific picks use the same names as the toolbar, with an empty input for inherited text. */
export const blockScriptFontOptions = blockFontChoices.filter(item => item.value !== "font:default")
  .map(item => ({...item,value:item.value.slice("font:".length)}));

/**
 * @param language - Provider locale of this workspace.
 * @param size - Selected point size, null for mixed formatting, empty for inherited formatting.
 * @returns Shared props for the localized Editor UI size selector.
 */
export function blockFontSizeField(language: string, size: string | null) {
  const locale = language.toLowerCase().startsWith("en") ? "en" as const : "zh-CN" as const;
  const points = size ? Number.parseFloat(size) || null : null;
  const placeholder = locale === "en" ? size === null ? "Mixed" : "Size" : size === null ? "混合字号" : "字号";
  return {locale, points, placeholder, formatState:points === null ? "mixed" : "single"};
}

/** Legacy command entries for integrations that provide their own size menu. */
export const blockSizeChoices = createEditorFontSizeOptions("zh-CN").map(option => ({ value: `size:${option.value}`, label: option.label }));

/** Block types already supported by the product's formatting commands. */
export const blockTypeChoices = [
  { value: "paragraph", label: "正文" },
  ...[1, 2, 3, 4, 5, 6].map(level => ({ value: `heading:${level}`, label: `标题 ${level}` })),
  { value: "codeBlock", label: "代码块" }
];
