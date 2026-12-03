import type { MindMapDropLocation, MindMapDropTarget, MindMapHit } from "./types";

/** Gap hit tolerance in screen pixels so a small zoom still has a reachable slot. */
const SLOT_MARGIN = 24;

/**
 * Captures eligible peers when the drag starts. Later pointer events only scan cached world rectangles.
 * @param hits - All visible topic rectangles.
 * @param roots - Topmost selected subtrees.
 * @param moving - Visible parts of those subtrees, including their roots.
 * @param layout - Current renderer arrangement.
 * @param scale - World-to-screen scale captured for this gesture.
 * @returns Hit resolver shared by the preview and the final release.
 */
export function createMindMapDropResolver(hits: readonly MindMapHit[], roots: readonly MindMapHit[],
  moving: readonly MindMapHit[], layout: string, scale: number) {
  const rootNodes = new Set(roots.map(hit => hit.node)), movingNodes = new Set(moving.map(hit => hit.node));
  const parent = roots[0]?.node.parent;
  const commonParent = parent && roots.every(hit => hit.node.parent === parent) ? parent : null;
  const sameSide = commonParent?.isRoot && layout === "mindMap";
  const side = roots[0]?.node.dir;
  const canSort = commonParent && (!sameSide || roots.every(hit => hit.node.dir === side));
  const axis = layout === "organizationStructure" || (layout === "timeline" && !commonParent?.parent) ? "x" : "y";
  const cross = axis === "x" ? "y" : "x";
  const span = axis === "x" ? "width" : "height", breadth = axis === "x" ? "height" : "width";
  const margin = SLOT_MARGIN / scale;
  const peers = canSort ? hits.filter(hit => hit.node.parent === commonParent && !movingNodes.has(hit.node)
    && (!sameSide || hit.node.dir === side)) : [];
  const siblings = new Set(peers);
  let first = Infinity, last = -Infinity;
  for (const peer of peers) {
    first = Math.min(first, peer[axis]);
    last = Math.max(last, peer[axis] + peer[span]);
  }
  const floating = roots.every(hit => !hit.node.parent);

  /** @param x - World x. @param y - World y. @param detach - Whether Alt/Option is held. @returns Current drop outcome. */
  return function resolve(x: number, y: number, detach: boolean): MindMapDropTarget {
    const coordinate = axis === "x" ? x : y, across = cross === "x" ? x : y;
    // The dragged roots' old rectangles are permeable. Their descendants still block cycles.
    const hit = hits.find(item => !rootNodes.has(item.node) && x >= item.x && x <= item.x + item.width
      && y >= item.y && y <= item.y + item.height);
    if (hit) {
      if (movingNodes.has(hit.node)) return { kind: "invalid" };
      if (hit.node === commonParent) return { kind: "cancel" };
      if (siblings.has(hit)) {
        const position = (coordinate - hit[axis]) / hit[span];
        if (position <= 0.3 || position >= 0.7) return { kind: "reorder", hit, axis, placement: position < 0.5 ? "before" : "after" };
      }
      return { kind: "attach", hit };
    }
    if (detach || floating) return { kind: "float" };
    if (coordinate < first - margin || coordinate > last + margin) return { kind: "cancel" };

    // Within the sibling lane choose the nearest edge, including gaps made by larger subtrees.
    let nearest: MindMapDropTarget = { kind: "cancel" };
    let distance = Infinity;
    for (const peer of peers) {
      if (across < peer[cross] - margin || across > peer[cross] + peer[breadth] + margin) continue;
      const start = peer[axis], end = start + peer[span];
      const before = Math.abs(coordinate - start), after = Math.abs(coordinate - end);
      const gap = Math.min(before, after);
      if (gap >= distance) continue;
      nearest = { kind: "reorder", hit: peer, axis, placement: before < after ? "before" : "after" };
      distance = gap;
    }
    return nearest;
  };
}

/** @param target - Current visual outcome. @returns Only the outcomes that can change the source. */
export function mindMapDropLocation(target: MindMapDropTarget | undefined): MindMapDropLocation | undefined {
  if (target?.kind === "attach") return { kind: "attach", parentId: target.hit.id };
  if (target?.kind === "reorder") return { kind: "reorder", anchorId: target.hit.id, placement: target.placement };
  if (target?.kind === "float") return { kind: "float" };
  return undefined;
}
