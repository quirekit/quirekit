import type { EditorUITableSplitPanelProps } from "./types";

/** @param label - Host language. @returns Shared limits, input labels and action text for cell subdivision. */
export function editorUITableSplitFields(label: EditorUITableSplitPanelProps["label"]) {
  return {
    limits: { min: 1, max: 32, step: 1, smallStep: 1, clampValueOnBlur: false, width: "100%" },
    fields: [
      { key: "columns", caption: label("列数", "Columns"), label: label("拆分列数", "Split columns") },
      { key: "rows", caption: label("行数", "Rows"), label: label("拆分行数", "Split rows") }
    ],
    hint: label("原有内容保留在左上单元格。", "Existing content stays in the top-left cell."),
    apply: label("拆分单元格", "Split cell")
  } as const;
}
