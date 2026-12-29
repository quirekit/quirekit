import type { InkRenderers } from "@quirekit/whiteboard-core";
import { booleanOpDWithPolyTree, ClipType, FillRule, intersectD, PolyTreeD, type PolyPathD } from "clipper2-ts";
import { whiteboardRecord } from "@quirekit/whiteboard";
import { v4 as uuid } from "uuid";
import { boxOf, center, extentOf, intersects, path, rawBounds, rotate } from "../../model/geometry";
import type { Box, Item, Point } from "../../model/types";
import { brushOf } from "../../model/brush";
import { inkBounds } from "../../model/ink/coverage";
import { inkMask } from "../../model/mask";
import { solidInk } from "../../render/mask";
import type { pigmentProbe } from "./coverage";
import { inkArea, inkShape } from "./shape";

/** @param tree - Alternating filled contours and holes. @returns Independently selectable islands. */
function components(tree: PolyPathD): Point[][][] {
  const parts: Point[][][] = [];
  const queue = [tree];
  while (queue.length) {
    const parent = queue.pop()!;
    for (let i = 0; i < parent.count; i++) {
      const island = parent.child(i);
      const rings = [island.poly!];
      for (let j = 0; j < island.count; j++) {
        const hole = island.child(j);
        rings.push(hole.poly!);
        queue.push(hole);
      }
      if (inkArea(rings) > 1e-6) parts.push(rings);
    }
  }
  return parts;
}

/** @param item - Source ink. @param eraser - Merged swept disks in world coordinates.
 * @param bounds - Shared coarse extent.
 * @param probe - Optional texture and dash coverage test.
 * @returns Remaining fragments, an empty array for deletion or undefined for no hit.
 * @param inks - Optional brush renderers for this surface.
 */
export function cutStroke(
  item: Item,
  eraser: Point[][],
  bounds = extentOf(eraser),
  probe?: ReturnType<typeof pigmentProbe>,
  inks?: InkRenderers
): Item[] | undefined {
  if (item.type !== "freedraw" || item.isDeleted || item.locked || item.opacity === 0 || !eraser.length) return;
  const pad = Number(item.strokeWidth ?? 2) * 2;
  if (
    !intersects(inkBounds(item, boxOf(item)), {
      x: bounds.x - pad,
      y: bounds.y - pad,
      width: bounds.width + 2 * pad,
      height: bounds.height + 2 * pad
    })
  )
    return;
  const pivot = center(rawBounds(item)),
    angle = Number(item.angle ?? 0);
  const ink = inkShape(item, inks);
  const cut = angle ? eraser.map(ring => ring.map(p => rotate(p, pivot, -angle))) : eraser;
  const removed = intersectD(ink, cut, FillRule.NonZero, 3);
  if (!removed.length) return;
  // Empty spaces in a grainy brush must neither create an undo entry nor leave selectable empty shells.
  const pigment = probe && !solidInk(item) ? { ...item, angle: 0, opacity: 100 } : undefined;
  if (pigment && !probe!(pigment, removed, extentOf(removed))) return;
  const tree = new PolyTreeD();
  booleanOpDWithPolyTree(ClipType.Difference, ink, cut, tree, FillRule.NonZero, 3);
  const extra = whiteboardRecord(item.customData) ? { ...item.customData } : {};
  delete extra.quirekitContour;
  const samples = path(item),
    prior = inkMask(item);
  // Each surviving island rotates about its own center. Compensate for the pivot change
  // so painting, picking and moving the pieces all agree even on an already rotated stroke.
  const parts = components(tree)
    .map(rings => ({ rings, box: extentOf(rings) }))
    .filter(({ rings, box }) => !pigment || probe!(pigment, rings, box));
  const sx = prior ? item.width / prior.w : 1,
    sy = prior ? item.height / prior.h : 1;
  parts.sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y);
  return parts.map(({ rings, box }, index) => {
    const origin = center(box),
      world = rotate(origin, pivot, angle);
    const mask = {
      brush: prior?.brush ?? brushOf(item),
      width: prior?.width ?? Number(item.strokeWidth ?? 2),
      w: box.width / sx,
      h: box.height / sy,
      rings: rings.map(ring => ring.flatMap(p => [(p.x - box.x) / sx, (p.y - box.y) / sy]))
    };
    const result: Item = {
      ...item,
      id: index ? uuid() : item.id,
      x: box.x + (world.x - origin.x),
      y: box.y + (world.y - origin.y),
      width: box.width,
      height: box.height,
      points: samples.map(p => [p.x - box.x, p.y - box.y]),
      customData: { ...extra, quirekitInkMask: mask },
      version: Number(item.version ?? 0) + 1,
      updated: Date.now(),
      lastCommittedPoint: null
    };
    if (index) delete result.index;
    return result;
  });
}
