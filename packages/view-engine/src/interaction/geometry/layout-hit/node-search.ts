import {
  containsQuirePoint,
  measureQuireRectDistanceSquaredToPoint
} from "@quirekit/renderer";
import type { QuirePoint } from "@quirekit/renderer";
import type { QuireLayoutNode } from "../../../layout";
import { isQuirePointerTransparentLayoutNode } from "../../layout-node-role";
import { isTextContentLayoutNode } from "./node-position";

/**
 * Finds the nearest editable text layout node to a document-blank point.
 *
 * @param nodes - Layout nodes to inspect.
 * @param point - Canvas point being hit-tested.
 * @returns Nearest editable text layout node, or null when none exists.
 */
export function findNearestEditableTextLayoutNodeToPoint(
  nodes: readonly QuireLayoutNode[],
  point: QuirePoint
): QuireLayoutNode | null {
  return findNearestLayoutNodeToPoint(nodes, point, isTextContentLayoutNode);
}

/**
 * Finds the nearest leaf layout node to a viewport point outside document bounds.
 *
 * @param nodes - Layout nodes to inspect.
 * @param point - Canvas point being hit-tested.
 * @param predicate - Optional filter used to ignore non-matching nodes.
 * @returns Nearest matching layout node, or null when none exists.
 */
export function findNearestLayoutNodeToPoint(
  nodes: readonly QuireLayoutNode[],
  point: QuirePoint,
  predicate: (node: QuireLayoutNode) => boolean = () => true
): QuireLayoutNode | null {
  const leafNodes = flattenLeafLayoutNodes(nodes).filter(predicate);
  let nearest: QuireLayoutNode | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const node of leafNodes) {
    const distance = measureQuireRectDistanceSquaredToPoint(node.rect, point);

    if (distance < nearestDistance) {
      nearest = node;
      nearestDistance = distance;
    }
  }

  return nearest;
}

/**
 * Finds the deepest layout node whose rectangle contains a point.
 *
 * @param nodes - Layout nodes to inspect.
 * @param point - Canvas point being hit-tested.
 * @returns Deepest matching layout node, or null when none matches.
 */
export function findDeepestLayoutNodeAtPoint(
  nodes: readonly QuireLayoutNode[],
  point: QuirePoint
): QuireLayoutNode | null {
  for (let index = 0; index < nodes.length; index += 1) {
    if (!containsPoint(nodes[index]!, point)) continue;
    // Out-of-flow blocks such as text frames overlap the siblings beside them: the one with text nearest the point wins.
    let node = nodes[index]!;
    for (let next = index + 1; next < nodes.length && nodes[next]!.rect.y <= point.y; next += 1) {
      if (containsPoint(nodes[next]!, point) && textDistance(nodes[next]!, point) < textDistance(node, point)) node = nodes[next]!;
    }
    return findDeepestLayoutNodeAtPoint(node.children ?? [], point) ?? node;
  }

  return null;
}

/** @param node - Layout node. @param point - Canvas point. @returns Whether the node takes pointer hits at the point. */
const containsPoint = (node: QuireLayoutNode, point: QuirePoint) =>
  !isQuirePointerTransparentLayoutNode(node) && containsQuirePoint(node.rect, point);

/** @param node - Layout node. @param point - Canvas point. @returns Squared distance from the point to the node's nearest text. */
const textDistance = (node: QuireLayoutNode, point: QuirePoint) =>
  Math.min(Number.POSITIVE_INFINITY, ...(node.textFragments ?? []).map(fragment => measureQuireRectDistanceSquaredToPoint(fragment.rect, point)));

/**
 * Flattens layout nodes to their deepest selectable leaves.
 *
 * @param nodes - Layout nodes to flatten.
 * @returns Leaf layout nodes in document order.
 */
function flattenLeafLayoutNodes(
  nodes: readonly QuireLayoutNode[]
): readonly QuireLayoutNode[] {
  const leafNodes: QuireLayoutNode[] = [];

  for (const node of nodes) {
    if (isQuirePointerTransparentLayoutNode(node)) {
      continue;
    }

    const childLeaves = flattenLeafLayoutNodes(node.children ?? []);

    if (childLeaves.length > 0) {
      leafNodes.push(...childLeaves);
      continue;
    }

    leafNodes.push(node);
  }

  return leafNodes;
}
