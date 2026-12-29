/** Stable command names, icons and ordering for text tools contributed by both editor shells. */
export const textTools = [
  { value: "bold", command: "toggleBold", order: 121 },
  { value: "italic", command: "toggleItalic", order: 122 },
  { value: "underline", command: "toggleUnderline", order: 123 },
  { value: "strike", command: "toggleStrike", order: 124 },
  { value: "superscript", command: "toggleSuperscript", order: 124.1 },
  { value: "subscript", command: "toggleSubscript", order: 124.2 }
] as const;

/** The locale pair order matches the Classic catalog. The tool value also names its icon. */
export const textToolLabels = {
  bold: ["加粗", "Bold"],
  italic: ["斜体", "Italic"],
  underline: ["下划线", "Underline"],
  strike: ["删除线", "Strikethrough"],
  superscript: ["上标", "Superscript"],
  subscript: ["下标", "Subscript"]
} as const satisfies Record<typeof textTools[number]["value"], readonly [string, string]>;
