import { treeCollectionOptions } from "../../components/tree-view/collection";
import { restrictTreeChecks } from "../../components/tree-view/checks";
import { createTreeCollection, type TreeCollection } from "@ark-ui/vue/tree-view";
import { computed, shallowRef, watch } from "vue";
import type { QuireKitTreeNode } from "../../components/tree-view";

/**
 * Keeps supplied and asynchronously loaded nodes in the same tree collection.
 * @param nodes - Current root nodes supplied by the consumer.
 * @param label - Accessible name for the collection's synthetic root.
 * @param checkable - Restricts cascade descendants to enabled subtrees.
 * @returns The replaceable collection and its current root children.
 */
export function useTreeCollection(nodes: () => readonly QuireKitTreeNode[], label: () => string, checkable: () => boolean = () => false) {
  /** Retains cascade eligibility after Ark replaces a collection during async loading.
   * @param collection - Newly created or loaded tree collection.
   */
  function adaptChecks(collection: TreeCollection<QuireKitTreeNode>): void {
    if (checkable()) restrictTreeChecks(collection);
  }

  /** @returns A collection with stable values, readable labels and disabled state. */
  function createCollection() {
    const collection = createTreeCollection<QuireKitTreeNode>(treeCollectionOptions(nodes(), label()));
    adaptChecks(collection);
    return collection;
  }

  const collection = shallowRef(createCollection());
  const rootNodes = computed(() => collection.value.getNodeChildren(collection.value.rootNode));
  watch([nodes, checkable], () => { collection.value = createCollection(); });
  /** @param next - Ark's collection after a successful asynchronous child load. */
  function replaceCollection(next: TreeCollection<QuireKitTreeNode>): void {
    adaptChecks(next);
    collection.value = next;
  }
  return { collection, rootNodes, replaceCollection };
}
