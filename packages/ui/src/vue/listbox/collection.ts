import { createGridCollection, createListCollection } from "@ark-ui/vue/collection";
import type { GridCollection, ListCollection } from "@ark-ui/vue/collection";
import type {
  QuireKitListboxItem,
  QuireKitListboxLayout
} from "../../components/listbox";

import { listboxCollectionOptions, withListboxGridLoop } from "../../components/listbox/selection";

/**
 * 校验稳定标识与布局约束，把导航权威委托给 Ark 的 collection。
 *
 * @param items - 已按实际 DOM 分组顺序排列的可见候选。
 * @param layout - 线性列表或二维网格。
 * @param columnCount - 网格视觉布局对应的正整数列数。
 * @param loopFocus - 是否使未显式提供 loop 的网格行导航沿当前列环回。
 * @returns 供同一个 Ark Listbox Root 使用的集合。
 */
export function createListboxCollection(
  items: readonly QuireKitListboxItem[],
  layout: QuireKitListboxLayout,
  columnCount: number,
  loopFocus = false
): ListCollection<QuireKitListboxItem> | GridCollection<QuireKitListboxItem> {
  const options = listboxCollectionOptions(items, layout, columnCount);
  if (layout === "list") return createListCollection(options);
  return withListboxGridLoop(createGridCollection({ ...options, columnCount }), loopFocus);
}
