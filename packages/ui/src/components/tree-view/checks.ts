import type { QuireKitTreeNode, TreeCheckQueries } from "./types";

/**
 * @param collection - Current tree collection.
 * @param node - Row owning a checkbox.
 * @returns Whether the node or every reachable descendant is disabled.
 */
export function treeCheckDisabled(collection: TreeCheckQueries, node: QuireKitTreeNode): boolean {
  if (node.disabled || collection.getParentNodes(node.id).some(parent => parent.disabled)) return true;
  return collection.isBranchNode(node) && !collection.getDescendantNodes(node.id).some(child =>
    !child.disabled && !collection.getParentNodes(child.id).some(parent => parent.disabled));
}

/**
 * Exclude disabled subtrees from Ark cascade selection, including after an async collection replacement.
 * @param collection - A new collection owned by the current tree.
 */
export function restrictTreeChecks<Args extends unknown[]>(collection: TreeCheckQueries & {
  getDescendantValues: (...args: Args) => string[];
  findNode: (id: string) => QuireKitTreeNode | undefined;
}): void {
  const descendants = collection.getDescendantValues;
  collection.getDescendantValues = (...args) => {
    const original = descendants(...args);
    const enabled = original.filter(id => {
      const node = collection.findNode(id);
      return node !== undefined && !node.disabled && !collection.getParentNodes(id).some(parent => parent.disabled);
    });
    // Preserve disabled branches' actual children for state display, while preventing activation in the checkbox.
    return enabled.length ? enabled : original;
  };
}
