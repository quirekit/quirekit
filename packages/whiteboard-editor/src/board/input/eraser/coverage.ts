import type { InkRenderers } from "@quirekit/whiteboard-core";
import { inkPath } from "../../model/mask";
import type { Box, Item, Point } from "../../model/types";
import { paint } from "../../render/paint";

/**
 * @param owner - Surface owner for a single completed gesture.
 * @returns A reusable, bounded alpha probe for bristles and dashed lines. Its bitmap never enters the scene.
 * @param inks - Optional brush renderers for this surface.
 */
export function pigmentProbe(owner: Document, inks?: InkRenderers) {
  let canvas: HTMLCanvasElement | undefined;
  /** @param item - Unrotated ink. @param rings - Candidate contours. @param box - Probe extent.
   * @returns Whether the contours carry visible pigment. Unresolvable hairlines are kept conservatively.
   */
  return function hasPigment(item: Item, rings: Point[][], box: Box): boolean {
    if (!box.width || !box.height) return false;
    // Only inspect a candidate after geometric overlap. Never read back the displayed canvas,
    // which also contains underlying shapes and other handwriting.
    const k = Math.min(3, 2048 / Math.max(box.width, box.height), Math.sqrt(1_000_000 / (box.width * box.height)));
    if (k * Number(item.strokeWidth ?? 2) < 0.5) return true;
    canvas ??= owner.createElement("canvas");
    canvas.width = Math.ceil(box.width * k);
    canvas.height = Math.ceil(box.height * k);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return true;
    ctx.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
    ctx.clip(new Path2D(inkPath(rings)), "evenodd");
    paint(ctx, [item], { inks });
    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) return true;
    return false;
  };
}
