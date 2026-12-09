import type { MindMapHit } from "./types";

/** Where a candidate parent grows its children. */
type MindMapGrowth = "left" | "right" | "down" | "any";

/** One side of a visible topic that can accept the dragged subtrees as children. */
interface MindMapAttachZone {
  /** Candidate parent. */ readonly hit: MindMapHit;
  /** Direction its children extend. */ readonly growth: MindMapGrowth;
  /** Side to place the moved topics on, only for the balanced main root. */ readonly side?: "left" | "right";
  /** Start of the cross-axis span covered by the topic and its visible children on this side. */ readonly from: number;
  /** End of that span. */ readonly to: number;
  /** Visible children on this side, ordered along the cross axis. */ readonly kids: readonly MindMapHit[];
}

/** A parent chosen by distance rather than by hovering over it. */
export interface MindMapProximityTarget {
  /** Candidate parent. */ readonly hit: MindMapHit;
  /** World point where the preview connector starts. */ readonly anchor: { readonly x: number; readonly y: number };
  /** Main-root side, when the balanced layout has two. */ readonly side?: "left" | "right";
  /** Existing child the moved topics go next to, so they land where the pointer is rather than last. */
  readonly slot?: { readonly hit: MindMapHit; readonly placement: "before" | "after"; readonly axis: "x" | "y" };
}

/**
 * Captures, once per gesture, where each stationary topic accepts children, so a release near a topic
 * attaches to it without the pointer having to land on the topic itself.
 * @param hits - All visible topic rectangles.
 * @param excluded - Dragged subtrees, which can never become their own parent.
 * @param layout - Renderer arrangement deciding growth directions.
 * @param reach - Largest accepted gap from the child side, in world units.
 * @returns Resolver of the nearest parent for a world point, or undefined when none is close.
 */
export function createMindMapProximity(hits: readonly MindMapHit[], excluded: ReadonlySet<unknown>, layout: string, reach: number) {
  const candidates = hits.filter(hit => !excluded.has(hit.node));
  const children = new Map<unknown, MindMapHit[]>();
  for (const hit of candidates) {
    const parent = hit.node.parent;
    if (parent) children.set(parent, [...children.get(parent) ?? [], hit]);
  }
  // The span covers the topic and its visible children, so the gap between a parent and its child column attaches to the parent.
  const zones: MindMapAttachZone[] = candidates.flatMap(hit => {
    const own = children.get(hit.node) ?? [];
    const zone = (growth: MindMapGrowth, side?: "left" | "right"): MindMapAttachZone => {
      const vertical = growth !== "down";
      const kids = (side ? own.filter(child => child.node.dir === side) : [...own])
        .sort((a, b) => vertical ? a.y - b.y : a.x - b.x);
      const from = Math.min(vertical ? hit.y : hit.x, ...kids.map(child => vertical ? child.y : child.x));
      const to = Math.max(vertical ? hit.y + hit.height : hit.x + hit.width, ...kids.map(child => vertical ? child.y + child.height : child.x + child.width));
      return { hit, growth, from, to, kids, ...(side ? { side } : {}) };
    };
    if (layout === "mindMap") return hit.node.isRoot ? [zone("left", "left"), zone("right", "right")] : [zone(hit.node.dir === "left" ? "left" : "right")];
    if (layout === "logicalStructure") return [zone("right")];
    if (layout === "logicalStructureLeft") return [zone("left")];
    if (layout === "organizationStructure") return [zone("down")];
    return [zone("any")];
  });

  /** @param zone - Chosen side. @param x - World x. @param y - World y. @returns The child to insert beside, by cross-axis order. */
  function slotOf(zone: MindMapAttachZone, x: number, y: number): Pick<MindMapProximityTarget, "slot"> {
    if (zone.growth === "any" || !zone.kids.length) return {};
    const axis = zone.growth === "down" ? "x" : "y", point = axis === "x" ? x : y;
    const size = axis === "x" ? "width" : "height";
    const next = zone.kids.find(kid => point < kid[axis] + kid[size] / 2);
    return { slot: next ? { hit: next, placement: "before", axis } : { hit: zone.kids.at(-1)!, placement: "after", axis } };
  }
  /** @param x - World x. @param y - World y. @returns The closest zone whose child side faces the point. */
  return function nearest(x: number, y: number): MindMapProximityTarget | undefined {
    let best: MindMapProximityTarget | undefined, distance = Infinity;
    for (const zone of zones) {
      const { hit } = zone, centerX = hit.x + hit.width / 2, centerY = hit.y + hit.height / 2;
      let main: number, cross: number, anchor: { x: number; y: number };
      if (zone.growth === "right" || zone.growth === "left") {
        const edge = zone.growth === "right" ? hit.x + hit.width : hit.x;
        // Only the half facing the children accepts; the other side belongs to the parent's own parent.
        if (zone.growth === "right" ? x < centerX : x > centerX) continue;
        main = Math.max(0, zone.growth === "right" ? x - edge : edge - x);
        cross = Math.max(0, zone.from - y, y - zone.to);
        anchor = { x: edge, y: centerY };
      } else if (zone.growth === "down") {
        if (y < centerY) continue;
        main = Math.max(0, y - hit.y - hit.height);
        cross = Math.max(0, zone.from - x, x - zone.to);
        anchor = { x: centerX, y: hit.y + hit.height };
      } else {
        main = Math.max(0, hit.x - x, x - hit.x - hit.width);
        cross = Math.max(0, hit.y - y, y - hit.y - hit.height);
        anchor = { x: centerX, y: centerY };
      }
      // Ties inside overlapping spans go to the topic whose connector would be shortest.
      const score = Math.hypot(main, cross) + Math.hypot(x - anchor.x, y - anchor.y) * 1e-3;
      if (Math.hypot(main, cross) > reach || score >= distance) continue;
      distance = score;
      best = { hit, anchor, ...(zone.side ? { side: zone.side } : {}), ...slotOf(zone, x, y) };
    }
    return best;
  };
}
