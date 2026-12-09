import type { MindMapDropLocation, MindMapDropTarget, MindMapHit } from "./types";
import { createMindMapProximity } from "./proximity";

/** Gap hit tolerance in screen pixels so a small zoom still has a reachable slot. */
const SLOT_MARGIN = 24;
/** Screen distance from a topic's child side within which a release still attaches to it. */
const ATTACH_REACH = 140;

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
  const proximity = createMindMapProximity(hits, movingNodes, layout, ATTACH_REACH / scale);
  /** @param x - World x. @param y - World y. @returns Attachment to the nearest topic, or no change. */
  function near(x: number, y: number): MindMapDropTarget {
    const found = proximity(x, y);
    if (!found) return { kind: "cancel" };
    // Near the current parent on the same side, the slot is a plain reorder among the remaining siblings.
    if (found.hit.node === commonParent && (!found.side || found.side === roots[0]?.node.dir)) {
      return found.slot && canSort ? { kind: "reorder", ...found.slot } : { kind: "cancel" };
    }
    return { kind: "attach", hit: found.hit, anchor: found.anchor, ...(found.side ? { side: found.side } : {}), ...(found.slot ? { slot: found.slot } : {}) };
  }

  /** @param x - World x. @param y - World y. @param detach - Whether Alt/Option is held. @returns Current drop outcome. */
  return function resolve(x: number, y: number, detach: boolean): MindMapDropTarget {
    const coordinate = axis === "x" ? x : y, across = cross === "x" ? x : y;
    // The dragged roots' old rectangles are permeable. Their descendants still block cycles.
    const hit = hits.find(item => !rootNodes.has(item.node) && x >= item.x && x <= item.x + item.width
      && y >= item.y && y <= item.y + item.height);
    if (hit) {
      if (movingNodes.has(hit.node)) return { kind: "invalid" };
      if (hit.node === commonParent && !(hit.node.isRoot && sameSide)) return { kind: "cancel" };
      if (siblings.has(hit)) {
        const position = (coordinate - hit[axis]) / hit[span];
        if (position <= 0.3 || position >= 0.7) return { kind: "reorder", hit, axis, placement: position < 0.5 ? "before" : "after" };
      }
      // On the balanced main root the pointer's half chooses the side.
      const side = hit.node.isRoot && layout === "mindMap" ? (x < hit.x + hit.width / 2 ? "left" : "right") : undefined;
      if (hit.node === commonParent && side === roots[0]?.node.dir) return { kind: "cancel" };
      return { kind: "attach", hit, ...(side ? { side } : {}) };
    }
    if (detach) return { kind: "float" };
    // A free topic attaches when released near a topic and otherwise moves freely.
    if (floating) { const target = near(x, y); return target.kind === "cancel" ? { kind: "float" } : target; }
    if (coordinate < first - margin || coordinate > last + margin) return near(x, y);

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
    return nearest.kind === "cancel" ? near(x, y) : nearest;
  };
}

/** @param target - Current visual outcome. @returns Only the outcomes that can change the source. */
export function mindMapDropLocation(target: MindMapDropTarget | undefined): MindMapDropLocation | undefined {
  if (target?.kind === "attach") return { kind: "attach", parentId: target.hit.id, ...(target.side ? { side: target.side } : {}),
    ...(target.slot ? { anchorId: target.slot.hit.id, placement: target.slot.placement } : {}) };
  if (target?.kind === "reorder") return { kind: "reorder", anchorId: target.hit.id, placement: target.placement };
  if (target?.kind === "float") return { kind: "float" };
  return undefined;
}
