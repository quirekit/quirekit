import type {
  QuireMeasuredContainer,
  QuireMeasuredContainerItem,
  QuireMeasuredItemList
} from "./types";

/** Item lists of containers whose items are generated when they are read. */
const itemLists = new WeakMap<QuireMeasuredContainer, QuireMeasuredItemList>();

/**
 * Reads the measured items of a container by index.
 *
 * Pagination reads the items of the pages it drives and a few anchors, never
 * the whole container. A container built over a list is read through it, so
 * its unread items are never generated; any other container is its array.
 *
 * @param container - Measured container.
 * @returns Its items by index.
 */
export function readQuireMeasuredItemList(container: QuireMeasuredContainer): QuireMeasuredItemList {
  return itemLists.get(container) ?? container.items;
}

/**
 * Creates a measured container whose items come from a list.
 *
 * `items` stays the complete clone-safe contract: it is generated from the
 * list on first read, which a background job does when it clones the
 * container. The list itself is kept beside the container because it carries
 * functions.
 *
 * @param identity - Container id and source range.
 * @param list - Items by index.
 * @param onMaterialize - Called when the complete array is generated.
 * @returns Measured container read through the list.
 */
export function createQuireListedMeasuredContainer(
  identity: Pick<QuireMeasuredContainer, "id" | "range">,
  list: QuireMeasuredItemList,
  onMaterialize?: () => void
): QuireMeasuredContainer {
  let items: readonly QuireMeasuredContainerItem[] | undefined;
  const container: QuireMeasuredContainer = {
    id: identity.id,
    range: identity.range,
    get items() {
      if (items === undefined) {
        const all = new Array<QuireMeasuredContainerItem>(list.length);
        for (let index = 0; index < all.length; index += 1) {
          all[index] = list.at(index)!;
        }
        items = all;
        onMaterialize?.();
      }
      return items;
    }
  };
  itemLists.set(container, list);
  return container;
}
