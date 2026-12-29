import { recordContour } from "../render/brushes/portable";
import { whiteboardRecord } from "@quirekit/whiteboard";
import { FillRule, intersectD, unionD } from "clipper2-ts";
import type { BrushDefinition } from "@quirekit/whiteboard-core";
import { extentOf, path } from "../model/geometry";
import { contours, inkMask } from "../model/mask";
import { applyBrush, brushes, brushOf } from "../model/brush";
import type { Item, Point } from "../model/types";
import type { Board } from "../session";

/** @param item - Local sample carrier. @param id - Registered brush. @param spec - Installed outline generator.
 * @returns Self-contained native ink. A reader needs no generator to display, erase or export it.
 */
export function compileInk(item: Item, id: string, spec: BrushDefinition): Item {
  const source = path(item);
  if (!source.length) return item;
  const data = whiteboardRecord(item.customData) ? item.customData : {};
  const width = Number(item.strokeWidth ?? spec.defaultWidth);
  const pressures = Array.isArray(item.pressures) ? item.pressures : [];
  const tilts = Array.isArray(data.quirekitTilt) ? data.quirekitTilt : [];
  const samples = source.map(({ x, y }, i) => ({
    x: x - item.x,
    y: y - item.y,
    pressure: Number(pressures[i] ?? 0.5),
    tilt: Number(tilts[i] ?? 0)
  }));
  const seed = Number(item.seed ?? 0);
  const plan = spec.build({ samples, seed, width });
  let count = 0;
  const paths = plan.rings.map((ring) => {
    count += ring.length;
    if (ring.length < 3 || count > 100000) throw new RangeError("Invalid brush contour");
    return ring.map(({ x, y }) => {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !(Math.abs(x) <= 1e7 && Math.abs(y) <= 1e7))
        throw new RangeError("Invalid brush point");
      return { x: x + item.x, y: y + item.y };
    });
  });
  // Normalize once to non-overlapping contours. A restyle must never reveal erased samples.
  const polygons = inkMask(item)
    ? intersectD(paths, contours(item), FillRule.EvenOdd, 3)
    : unionD(paths, [], FillRule.EvenOdd, 3);
  if (!polygons.length) throw new Error("Empty brush outline");
  return maskStroke({
    ...item,
    customData: { ...data, quirekitBrush: "pen", quirekitExtensionBrush: { id, version: spec.version } }
  }, polygons, source, width);
}

/** @param item - Fresh unrotated stroke. @param polygons - Visible scene contours, including holes.
 * @param source - Original scene samples. @param width - Nib width used to create the outline.
 * @returns A portable mask with samples relative to the visible bounds, ready for selection and export.
 */
export function maskStroke(item: Item, polygons: Point[][], source = path(item), width = Number(item.strokeWidth ?? 2)): Item {
  const data = whiteboardRecord(item.customData) ? { ...item.customData } : {};
  delete data.quirekitContour;
  const box = extentOf(polygons);
  const mask = {
    brush: brushOf(item),
    width,
    w: box.width,
    h: box.height,
    rings: polygons.map((r) => r.flatMap((p) => [p.x - box.x, p.y - box.y]))
  };
  return {
    ...item,
    ...box,
    points: source.map((p) => [p.x - box.x, p.y - box.y]),
    customData: {
      ...data,
      quirekitInkMask: mask
    }
  };
}

/** @param item - Existing editable ink. @param board - Installed creation set. @param id - Chosen brush.
 * @param style - Device nib preference. @returns Portable stroke retaining clipping on restyle. */
export function styleInk(item: Item, board: Board, id: string, style: { width: number; color: string }): Item {
  const native = brushes.find((name) => name === id);
  const next = applyBrush(item, native ?? "pen", style);
  const data = whiteboardRecord(next.customData) ? { ...next.customData } : {};
  delete data.quirekitExtensionBrush;
  delete data.quirekitContour;
  const styled = { ...next, customData: data };
  const brush = board.registry.addBrushes.get(id);
  if (!brush) return recordContour(styled, board.registry.addInkRenderers);
  try {
    return compileInk(styled, id, brush);
  } catch {
    return item;
  }
}

/** @param item - Original stroke. @param board - Creating instance. @returns The compiled preview, or a safe plain stroke on a plugin error. */
export function finishInk(item: Item, board: Board): Item {
  const brush = board.registry.addBrushes.get(board.brush);
  if (!brush) return item;
  try {
    return compileInk(item, board.brush, brush);
  } catch (error) {
    board.warn(board.t("笔刷绘制失败，已保留原笔迹", "Brush failed. Original stroke retained."));
    return item;
  }
}
