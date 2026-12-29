import type { QuireMountedTableChromeAnchor } from "@quirekit/core";
import type { EditorUILocale, EditorUITableAxis } from "../types";

/**
 * Resolves indexed accessible copy for one materialized axis handle.
 *
 * @param locale - Product locale used for the visible tooltip and ARIA label.
 * @param axis - Row or column axis.
 * @param index - Zero-based source axis index.
 * @param move - Whether the selected handle owns reorder intent.
 * @returns Localized label containing the exact source index.
 */
export function createEditorUITableRailLabel(
  locale: EditorUILocale,
  axis: EditorUITableAxis,
  index: number,
  move: boolean
): string {
  const ordinal = index + 1;
  if (locale === "zh-CN") {
    return move
      ? `拖拽第 ${ordinal} ${axis === "row" ? "行" : "列"}调整顺序`
      : `选择第 ${ordinal} ${axis === "row" ? "行" : "列"}`;
  }
  const noun = axis === "row" ? "row" : "column";
  return move
    ? `Drag ${noun} ${ordinal} to reorder`
    : `Select ${noun} ${ordinal}`;
}

/**
 * Resolves indexed insertion copy for the one materialized gap.
 *
 * @param locale - Product locale.
 * @param anchor - Canonical boundary anchor projected by the mounted View.
 * @returns Localized label containing the exact before/after result.
 */
export function createEditorUITableInsertionLabel(locale: EditorUILocale, anchor: QuireMountedTableChromeAnchor): string {
  const boundary = anchor.boundaryIndex ?? 0;
  const noun = anchor.kind === "insert-row" ? "row" : "column";
  if (locale === "zh-CN") {
    return boundary === 0
      ? `在第 1 ${noun === "row" ? "行" : "列"}前插入一${noun === "row" ? "行" : "列"}`
      : `在第 ${boundary} ${noun === "row" ? "行" : "列"}后插入一${noun === "row" ? "行" : "列"}`;
  }
  return boundary === 0
    ? `Insert ${noun} before ${noun} 1`
    : `Insert ${noun} after ${noun} ${boundary}`;
}

/**
 * Resolves indexed resize copy for the one materialized boundary segment.
 *
 * @param locale - Product locale.
 * @param anchor - Canonical resize segment projected by the mounted View.
 * @returns Localized label containing the exact source axis index.
 */
export function createEditorUITableResizeLabel(locale: EditorUILocale, anchor: QuireMountedTableChromeAnchor): string {
  const axis = anchor.kind === "resize-row" ? "row" : "column";
  const index = (axis === "row"
    ? anchor.rowIndex
    : anchor.columnIndex) ?? 0;
  if (locale === "zh-CN") {
    return `调整第 ${index + 1} ${axis === "row" ? "行高" : "列宽"}`;
  }
  return `Resize ${axis} ${index + 1}`;
}
