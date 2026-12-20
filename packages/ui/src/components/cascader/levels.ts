import type { QuireKitTreeNode } from "../tree-view";

/**
 * Walk a tentative path only while each expanded branch still exists and remains enabled.
 * @param nodes - Prepared hierarchy with inherited lock state.
 * @param path - Path being browsed, separate from the committed selection.
 * @returns One sibling list per visible level.
 */
export function cascaderLevels(nodes: readonly QuireKitTreeNode[], path: readonly string[]) {
  const levels = [nodes];
  let siblings = nodes;
  for (const id of path) {
    const children = siblings.find(node => node.id === id && !node.disabled)?.children;
    if (!children?.length) break;
    levels.push(children);
    siblings = children;
  }
  return levels;
}
