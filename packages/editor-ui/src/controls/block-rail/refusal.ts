import type { BlockRejection } from "@quirekit/extensions";

const REASONS = {
  "stale": ["文档已经变了，请重新拖动", "The document changed; drag again"],
  "cross-scope": ["只能在所在的表格单元格、文本框或页眉页脚里移动", "Blocks move only within their own cell, text box or header"],
  "self": ["已在这里", "Already here"],
  "read-only": ["文档只读，不能移动", "The document is read-only"],
  "protected": ["文档受保护，这里不能移动", "The document is protected here"],
  "locked": ["内容控件已锁定，不能移动", "A content control is locked"],
  "schema": ["不能放在这里", "Cannot be placed here"],
  "anchor": ["块里有跨出的书签、批注或域，不能单独移动", "A bookmark, comment or field reaches outside the blocks"],
  "revision": ["块里有别处移动来的内容、待删除的段落标记或表格修订，先处理这些修订再移动", "Resolve the moved content, deleted paragraph mark or table change in these blocks first"],
  "unsupported": ["这类块不能移动", "These blocks cannot be moved"]
} satisfies Record<BlockRejection, readonly [string, string]>;

/**
 * @param reason - Why a block move is refused.
 * @param english - Whether to word it in English.
 * @returns The reason for the person dragging.
 */
export function describeEditorUIBlockRefusal(reason: keyof typeof REASONS, english = false): string {
  return REASONS[reason][english ? 1 : 0];
}
