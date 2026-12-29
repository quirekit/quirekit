import { area, center } from "../model/geometry";
import { paint } from "../render/paint";
import type { Board } from "../session";
import { node } from "../ui/dom";
import type { Asset } from "./types";

/** @param board - Workspace. @param entry - Local item. @returns Static, offline library tile. */
export function thumbnail(board: Board, entry: Asset): HTMLCanvasElement {
  const canvas = node(board, "canvas");
  canvas.width = 220;
  canvas.height = 136;
  const ctx = canvas.getContext("2d")!,
    box = area(entry.elements),
    p = center(box);
  const k = Math.min(194 / (box.width || 1), 110 / (box.height || 1));
  ctx.setTransform(k, 0, 0, k, 110 - p.x * k, 68 - p.y * k);
  paint(ctx, entry.elements, { inks: board.registry.addInkRenderers,  print: true });
  return canvas;
}
