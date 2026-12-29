import { center, rotate } from "../../model/geometry";
import type { Item, Point } from "../../model/types";
import { workspace } from "../../model/viewport";
import type { Board } from "../../session";
import { textFont } from "../../model/text/font";

/**
 * @param canvas - Source of the exact font metrics used for painting.
 * @param label - Existing, unmodified display lines.
 * @param point - Double click in scene coordinates.
 * @param source - Native value with hard breaks only.
 * @returns Nearest UTF-16 caret boundary, including wrapped and rotated text.
 */
export function textOffset(canvas: HTMLCanvasElement, label: Item, point: Point, source: string): number {
  const local = rotate(point, center(label), -Number(label.angle ?? 0));
  const size = Number(label.fontSize ?? 20);
  const lines = String(label.text ?? source).split("\n");
  const row = Math.max(0, Math.min(lines.length - 1, Math.floor((local.y - label.y) / (size * Number(label.lineHeight ?? 1.25)))));
  let start = 0;
  // Only explicit breaks occupy an offset in the native value.
  for (let i = 0; i < row; i++) {
    start += lines[i]!.length;
    if (source[start] === "\n") start++;
  }
  const line = lines[row]!;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.font = "500 " + size + "px " + textFont(label);
  const align = label.textAlign === "center" ? 0.5 : label.textAlign === "right" ? 1 : 0;
  const x = local.x - label.x - (label.width - ctx.measureText(line).width) * align;
  // Measure prefixes only on entry, respecting browser kerning and whole emoji clusters.
  const stops = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(line), part => part.index);
  stops.push(line.length);
  let lo = 0, hi = stops.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const a = ctx.measureText(line.slice(0, stops[mid])).width;
    const b = ctx.measureText(line.slice(0, stops[mid + 1])).width;
    if (x < (a + b) / 2) hi = mid;
    else lo = mid + 1;
  }
  ctx.restore();
  return Math.min(source.length, start + stops[lo]!);
}

/**
 * Pan just enough to clear the floating controls when new text crosses an edge.
 * @param board - Workspace with an uncommitted typing preview.
 * @param label - Laid out text in scene coordinates, including soft breaks.
 * @param source - Value without soft breaks.
 * @param caret - Native offset at the moving end of the selection.
 * @returns Whether a repaint is needed after a caret-only movement.
 */
export function revealTextRow(board: Board, label: Item, source: string, caret: number): boolean {
  const viewport = workspace(board.midpoint, false);
  if (viewport.height <= 0 || viewport.width <= 0) return false;
  const lines = String(label.text ?? source).split("\n");
  let row = 0, start = 0;
  while (row < lines.length - 1 && start + lines[row]!.length < caret) {
    start += lines[row++]!.length;
    if (source[start] === "\n") start++;
  }
  const height = Number(label.fontSize ?? 20) * Number(label.lineHeight ?? 1.25);
  const angle = Number(label.angle ?? 0);
  const middle = center(label);
  const ctx = board.canvas.getContext("2d")!;
  const line = lines[row]!;
  ctx.save();
  ctx.font = "500 " + Number(label.fontSize ?? 20) + "px " + textFont(label);
  const align = label.textAlign === "center" ? 0.5 : label.textAlign === "right" ? 1 : 0;
  const x = label.x + (label.width - ctx.measureText(line).width) * align + ctx.measureText(line.slice(0, caret - start)).width;
  ctx.restore();
  const point = rotate({ x, y: label.y + (row + 0.5) * height }, middle, angle);
  // Compare projected ink with local tool insets. Never rescale or move the object.
  const camera = board.camera;
  const screenX = camera.x + point.x * camera.k;
  const edge = Math.min(viewport.width / 2, 14 + height * Math.abs(Math.sin(angle)) * camera.k / 2);
  const dx = Math.max(viewport.x + edge, Math.min(viewport.x + viewport.width - edge, screenX)) - screenX;
  const y = camera.y + point.y * camera.k;
  const half = Math.min(viewport.height / 2,
    height * Math.abs(Math.cos(angle)) * camera.k / 2 + 6);
  const offset = Math.max(viewport.y + half, Math.min(viewport.y + viewport.height - half, y)) - y;
  if (offset || dx) {
    camera.x += dx;
    camera.y += offset;
    camera.fitted = false;
    delete camera.preferredZoom;
  }
  return !!(offset || dx);
}
