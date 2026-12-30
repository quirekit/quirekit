import type { SimpleInstance, SimpleNode } from "../../vendor/types";
import type { MindMapBounds, MindMapSelectionBounds } from "../overview/types";

/**
 * @param instance - Owned renderer.
 * @param generation - Current layout version, unchanged during pan and zoom.
 * @returns Union of the selected topics' rectangles in world units, or null without a selection.
 */
export function mindMapSelectionBounds(instance: SimpleInstance, generation: number): MindMapSelectionBounds | null {
  const nodes = instance.renderer.activeNodeList.filter(node => node.group);
  if (!nodes.length) return null;
  if (nodes.length === 1) return singleSelection(nodes[0]!, generation);
  const left = Math.min(...nodes.map(node => node.left)), top = Math.min(...nodes.map(node => node.top));
  return { x: left, y: top, width: Math.max(...nodes.map(node => node.left + node.width)) - left,
    height: Math.max(...nodes.map(node => node.top + node.height)) - top };
}

const cache = new WeakMap<SimpleNode, { version: number; bounds: MindMapSelectionBounds }>();

/** @param node - Visible topic. @returns World rectangle independent of the current viewport. */
function rectangle(node: SimpleNode): MindMapBounds {
  return { x: node.left, y: node.top, width: node.width, height: node.height };
}

/**
 * Visit visible relatives closest to the selection first. Bound both queue size and edge visits
 * even when the root has thousands of children. Panning reuses the same detached geometry.
 * @param node - Selected visible topic.
 * @param version - Settled layout generation.
 * @returns Geometry shared by the controls over this topic.
 */
function singleSelection(node: SimpleNode, version: number): MindMapSelectionBounds {
  const previous = cache.get(node);
  if (previous?.version === version) return previous.bounds;
  const queue = new Set([node]), nearby: MindMapBounds[] = [];
  let remaining = 128;
  for (const current of queue) {
    if (current !== node) nearby.push(rectangle(current));
    if (queue.size >= 65 || remaining <= 0) continue;
    if (current.parent) queue.add(current.parent);
    for (const child of current.children) {
      if (queue.size >= 65 || --remaining <= 0) break;
      if (child.group?.node.isConnected) queue.add(child);
    }
  }
  const bounds = { ...rectangle(node), nearby };
  cache.set(node, { version, bounds });
  return bounds;
}
