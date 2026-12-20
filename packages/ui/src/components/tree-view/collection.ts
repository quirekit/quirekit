import type { QuireKitTreeNode } from "./types";

const noChildren: readonly QuireKitTreeNode[] = Object.freeze([]);

/**
 * Share the synthetic root and leaf/placeholder distinction across the Ark adapters.
 * @param nodes - Top-level tree nodes in display order.
 * @param label - Label of the collection's synthetic root.
 * @returns Options consumed by Ark when building a new tree.
 */
export function treeCollectionOptions(nodes: readonly QuireKitTreeNode[], label: string) {
  return {
    rootNode: { id: "__quirekit_tree_root__", label, children: [...nodes] },
    nodeToValue: (node: QuireKitTreeNode) => node.id,
    nodeToString: (node: QuireKitTreeNode) => node.label,
    isNodeDisabled: (node: QuireKitTreeNode) => node.disabled === true,
    // Ark reads children for each node-state query. Reuse the consumer's immutable snapshots.
    nodeToChildren: (node: QuireKitTreeNode) => (node.children ?? noChildren) as QuireKitTreeNode[],
    nodeToChildrenCount: (node: QuireKitTreeNode) => node.childrenCount ?? node.children?.length
  };
}
