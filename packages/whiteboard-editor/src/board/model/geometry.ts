import { inkBounds, visibleInk } from "./ink/coverage";
import { containsInk, inkMask } from "./mask";
import {candidates} from "./spatial";
import { isQuadratic, pathHit } from "./curves";
import type { Box, Camera, Item, Point } from "./types";

/** @param camera - View transform. @param screen - Local CSS position. @returns Scene position. */
export function scenePoint(camera: Camera, screen: Point): Point {
  return { x: (screen.x - camera.x) / camera.k, y: (screen.y - camera.y) / camera.k };
}

/** @param camera - View transform. @param anchor - Stationary CSS position. @param factor - Scale ratio. @returns Anchored transform. */
export function zoomAt(camera: Camera, anchor: Point, factor: number): Camera {
  const at = scenePoint(camera, anchor),
    k = Math.min(12, Math.max(0.04, camera.k * factor));
  return { x: anchor.x - at.x * k, y: anchor.y - at.y * k, k };
}

/** @param box - Extent. @returns Midpoint. */
export function center(box: Box): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** @param a - Start position. @param b - End position. @returns Drag rectangle in either direction. */
export function extent(a: Point, b: Point): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

/** @param a - First rectangle. @param b - Second rectangle. @returns Whether extents overlap. */
export function intersects(a: Box, b: Box): boolean {
  return a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
}

/** @param p - Point. @param origin - Fixed pivot. @param angle - Radians. @returns Rotated position. */
export function rotate(p: Point, origin: Point, angle: number): Point {
  const dx = p.x - origin.x,
    dy = p.y - origin.y,
    c = Math.cos(angle),
    s = Math.sin(angle);
  return { x: origin.x + c * dx - s * dy, y: origin.y + s * dx + c * dy };
}

/** @param item - Line, arrow or freehand stroke. @returns Unrotated absolute vertices. */
export function path(item: Item): Point[] {
  const points: Point[] = [];
  if (Array.isArray(item.points))
    for (const pair of item.points) {
      if (Array.isArray(pair) && typeof pair[0] === "number" && typeof pair[1] === "number") {
        points.push({ x: item.x + pair[0], y: item.y + pair[1] });
      }
    }
  return points;
}

/** @param boxes - Non-deleted extents. @returns Bounding rectangle with a safe empty origin. */
export function union(boxes: readonly Box[]): Box {
  if (!boxes.length) return { x: 0, y: 0, width: 0, height: 0 };
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const box of boxes) {
    x = Math.min(x, box.x);
    y = Math.min(y, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  return { x, y, width: right - x, height: bottom - y };
}

/** @param polygons - Closed scene contours. @returns Tight extent without the invisible original path. */
export function extentOf(polygons: Point[][]): Box {
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const ring of polygons)
    for (const p of ring) {
      x = Math.min(x, p.x);
      y = Math.min(y, p.y);
      right = Math.max(right, p.x);
      bottom = Math.max(bottom, p.y);
    }
  if (x === Infinity) return { x: 0, y: 0, width: 0, height: 0 };
  return { x, y, width: right - x, height: bottom - y };
}

const bounds = new WeakMap<Item, Box>();
/** @param item - Immutable scene object. @returns Raw path or shape bounds regardless of stroke direction. */
export function rawBounds(item: Item): Box {
  if (!Array.isArray(item.points) || inkMask(item)) return item;
  const cached = bounds.get(item);
  if (cached) return cached;
  const points = path(item);
  const box = points.length ? union(points.map(p => ({ ...p, width: 0, height: 0 }))) : item;
  bounds.set(item, box);
  return box;
}

/** @param item - Display object. @returns Rotated scene bounds. */
export function boxOf(item: Item): Box {
  const box = rawBounds(item),
    pivot = center(box);
  const c = Math.abs(Math.cos(Number(item.angle ?? 0))),
    s = Math.abs(Math.sin(Number(item.angle ?? 0)));
  const width = box.width * c + box.height * s,
    height = box.width * s + box.height * c;
  return { x: pivot.x - width / 2, y: pivot.y - height / 2, width, height };
}

/** @param items - Scene objects. @returns Combined visible area. */
export function area(items: readonly Item[]): Box {
  return union(items.filter(item => !item.isDeleted).map(boxOf));
}

/** @param item - Object. @param point - Scene position. @param padding - Scene tolerance. @returns Precise geometry hit result. */
export function hit(item: Item, point: Point, padding: number): boolean {
  if (item.isDeleted) return false;
  const box = rawBounds(item),
    pivot = center(box),
    p = rotate(point, pivot, -Number(item.angle ?? 0));
  const tolerance = padding + Number(item.strokeWidth ?? 1) / 2;
  const u = Math.abs(p.x - pivot.x) / (box.width / 2 + tolerance),
    v = Math.abs(p.y - pivot.y) / (box.height / 2 + tolerance);
  if (item.type === "freedraw") {
    if (u > 1 || v > 1) {
      const query = { x: point.x - padding, y: point.y - padding, width: 2 * padding, height: 2 * padding };
      if (!intersects(inkBounds(item, boxOf(item)), query)) return false;
    }
    const rings = visibleInk(item);
    if (rings) return containsInk(rings, p, padding);
  }
  if (u > 1 || v > 1) return false;
  if (item.type === "ellipse") return u * u + v * v <= 1;
  if (item.type === "diamond") return u + v <= 1;
  if (item.type === "frame" || item.type === "magicframe")
    return Math.min(box.width / 2 - Math.abs(p.x - pivot.x), box.height / 2 - Math.abs(p.y - pivot.y)) <= tolerance;
  if (!Array.isArray(item.points)) return true;
  return pathHit(path(item),p,tolerance,item.type==="freedraw" || !!item.roundness,isQuadratic(item));
}

/** @param items - Complete scene. @param item - Hit child or root. @returns The owner of a bound label, or the item itself. */
export function hitOwner(items: readonly Item[], item: Item): Item {
  return (item.containerId && items.find(parent => parent.id === item.containerId && !parent.isDeleted)) || item;
}

/** @param items - Ordered stack. @param point - Scene position. @param padding - Scene tolerance. @returns Topmost selectable parent. */
export function pick(items: readonly Item[], point: Point, padding: number): Item | undefined {
  const r=padding*1.5;
  const subset=candidates(items,{x:point.x-r,y:point.y-r,width:r*2,height:r*2},boxOf);
  for (let i = subset.length - 1; i >= 0; i--) {
    const item = subset[i]!;
    if (hit(item, point, padding)) return hitOwner(items, item);
  }
}
