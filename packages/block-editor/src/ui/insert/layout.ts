import { translateBlockText } from "../../localization/text";
import type { BlockTableSize } from "../../table/types";

/** Shared width for slash, toolbar, gutter and adjacent insertion surfaces. */
export const BLOCK_INSERT_MENU_WIDTH = "224px";

/** @param items - Installed catalog entries in feature order. @returns Nonempty groups in picker order. */
export function groupBlockInsertItems(items: readonly import("./types").BlockInsertItem[]) {
  return ["常用内容", "容器与提示", "布局与链接", "媒体与附件", "图形与数据", "文本与列表"]
    .map(label => ({ label, items: items.filter(item => item.group === label) })).filter(group => group.items.length);
}

/** @param locale - Active product language. @returns Accessible names for preset and custom table sizes. */
export function blockTablePickerLabels(locale: string) {
  const t = (source: string) => translateBlockText(locale, source);
  return {
    title: t("插入表格"), rows: t("行数"), columns: t("列数"), custom: t("自定义尺寸"), back: t("返回网格"), submit: t("插入"),
    size: ({ rowCount, columnCount }: BlockTableSize) => translateBlockText(locale, "{rows} 行 × {columns} 列", { rows: rowCount, columns: columnCount })
  };
}
