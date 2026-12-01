import type { SimpleInstance } from "../../vendor/types";
import type { MindMapBounds } from "../overview/types";

/**
 * @param instance - Owned renderer.
 * @returns Union of the selected topics' rectangles in world units, or null without a selection.
 */
export function mindMapSelectionBounds(instance: SimpleInstance): MindMapBounds | null {
  const nodes = instance.renderer.activeNodeList.filter(node => node.group);
  if (!nodes.length) return null;
  const left = Math.min(...nodes.map(node => node.left)), top = Math.min(...nodes.map(node => node.top));
  return { x: left, y: top, width: Math.max(...nodes.map(node => node.left + node.width)) - left,
    height: Math.max(...nodes.map(node => node.top + node.height)) - top };
}
