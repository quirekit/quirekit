import type { QuireMeasuredContainerItem, QuireMeasuredItemList } from "@quirekit/layout/pagination";
import type { QuireLayoutBox } from "../../types";

/**
 * Extends the first and last item of a list to the owning container range.
 *
 * Child boxes start inside their parent node. Carrying the outer boundary on
 * the edge items keeps page ranges and continuation positions source-complete
 * without a separate container item. Only the two edge items are replaced,
 * when they are read.
 *
 * @param list - Recursive child measured items in source order.
 * @param range - Owning renderer-neutral container range.
 * @returns Items whose outer boundaries cover the complete container source.
 */
export function extendQuireMeasuredItemListToContainerRange(
  list: QuireMeasuredItemList,
  range: QuireLayoutBox["range"]
): QuireMeasuredItemList {
  const lastIndex = list.length - 1;
  if (lastIndex < 0) return list;
  let first: QuireMeasuredContainerItem | undefined;
  let last: QuireMeasuredContainerItem | undefined;
  return {
    length: list.length,
    at(index) {
      if (index !== 0 && index !== lastIndex) return list.at(index);
      if (index === 0) {
        return first ??= extendEdge(list.at(0)!, range.from, lastIndex === 0 ? range.to : undefined);
      }
      return last ??= extendEdge(list.at(lastIndex)!, undefined, range.to);
    }
  };
}

/**
 * @param item - First or last item of a container.
 * @param from - Container start for the first item.
 * @param to - Container end for the last item.
 * @returns The item reaching the container boundary, or the item itself when it already does.
 */
function extendEdge(item: QuireMeasuredContainerItem, from: number | undefined, to: number | undefined): QuireMeasuredContainerItem {
  const start = from ?? item.range.from;
  const end = to ?? item.range.to;
  return start === item.range.from && end === item.range.to ? item : { ...item, range: { from: start, to: end } };
}
