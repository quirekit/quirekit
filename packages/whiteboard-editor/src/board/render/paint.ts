import {candidates} from "../model/spatial";
import { imageSource } from "../model/crop";
import { drawMarker } from "./markers";
import { sketch } from "./sketch";
import { preparePath } from "./mask";
import { paintInk } from "./ink";
import { fileCard } from "../files/reference";
import { paintFile } from "../files/paint";
import { isQuadratic, segmentEnd } from "../model/curves";
import { whiteboardWindowNote, whiteboardWebAddress } from "@quirekit/whiteboard";
import { boxOf, center, intersects, rawBounds } from "../model/geometry";
import { isRegion } from "../model/regions";
import { sticky } from "../model/objects";
import type { Box, Item } from "../model/types";
import type { PaintOptions } from "./types";

import { boardFont, textFont } from "../model/text/font";

/** @param ctx - Transformed target. @param item - Geometric primitive. */
function shape(ctx: CanvasRenderingContext2D, item: Item): void {
  if (["ellipse", "diamond", "rectangle"].includes(item.type) && !sticky(item) && sketch(ctx, item)) return;
  const { x, y, width: w, height: h } = item;
  ctx.beginPath();
  if (item.type === "ellipse") ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
  else if (item.type === "diamond") {
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x, y + h / 2);
    ctx.closePath();
  } else
    ctx.roundRect(x, y, w, h, whiteboardWindowNote(item) ? 9 : sticky(item) ? 3 : item.roundness || item.type === "embeddable" ? 12 : 0);
  if (sticky(item)) {
    ctx.shadowColor = "#26375024";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fill();
    ctx.shadowColor = "transparent";
  } else ctx.fill();
  ctx.stroke();
}

/** @param ctx - Transformed target. @param item - Stroke or arrow. @param options - Active renderers. */
function drawPath(ctx: CanvasRenderingContext2D, item: Item, options: PaintOptions): void {
  const points = preparePath(ctx, item);
  if (!points) return;
  const start = points[0],
    end = points.at(-1);
  if (!start || !end) return;
  if (item.type === "freedraw" && paintInk(ctx, item, points, options.inks)) return;
  if (item.type === "freedraw" || !sketch(ctx, item, points)) {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    if (points.length === 1) ctx.lineTo(start.x + 0.01, start.y);
    const exact = isQuadratic(item);
    for (let i = 1; i < points.length; i++) {
      const control = points[i]!,
        end = segmentEnd(points, i, item.type === "freedraw" || !!item.roundness, exact);
      if (end === control) ctx.lineTo(end.x, end.y);
      else ctx.quadraticCurveTo(control.x, control.y, end.x, end.y);
    }
    if (item.type === "line") ctx.fill();
    ctx.stroke();
  }
  drawMarker(ctx, points, item.startArrowhead, true);
  drawMarker(ctx, points, item.endArrowhead, false);
}

/** @param ctx - Transformed target. @param item - Text node. */
function drawText(ctx: CanvasRenderingContext2D, item: Item): void {
  const size = Number(item.fontSize ?? 20),
    height = size * Number(item.lineHeight ?? 1.25);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.font = "500 " + size + "px " + textFont(item);
  ctx.textBaseline = "middle";
  ctx.textAlign = item.textAlign === "center" ? "center" : item.textAlign === "right" ? "right" : "left";
  const x = item.x + (ctx.textAlign === "center" ? item.width / 2 : ctx.textAlign === "right" ? item.width : 0);
  String(item.text ?? "")
    .split("\n")
    .forEach((line, i) => ctx.fillText(line, x, item.y + (i + 0.5) * height));
}

const captions = new WeakMap<readonly Item[], Map<string, Item>>();

/** @param elements - Immutable scene stack. @returns Bound labels shared across camera changes. */
export function captionIndex(elements: readonly Item[]): Map<string, Item> {
  let labels = captions.get(elements);
  if (labels) return labels;
  labels = new Map<string, Item>();
  for (const item of elements)
    if (item.type === "text" && !item.isDeleted && typeof item.containerId === "string") labels.set(item.containerId, item);
  captions.set(elements, labels);
  return labels;
}

/** @param ctx - Destination with scene transform. @param item - Visible object. @param options - Resource and theme projection. @param label - Optional connector caption. */
function drawItem(ctx: CanvasRenderingContext2D, item: Item, options: PaintOptions, label?: Item): void {
  const p = center(rawBounds(item));
  ctx.save();
  if (label?.text) {
    // Exclude only the lettering from this connector. A solid mask would also hide the objects behind it.
    const bounds = boxOf(item), box = boxOf(label);
    const x = Math.min(bounds.x - 100, box.x - 10), y = Math.min(bounds.y - 100, box.y - 10);
    ctx.beginPath();
    ctx.rect(x, y, Math.max(bounds.x + bounds.width + 100, box.x + box.width + 10) - x,
      Math.max(bounds.y + bounds.height + 100, box.y + box.height + 10) - y);
    ctx.rect(box.x - 4, box.y - 2, box.width + 8, box.height + 4);
    ctx.clip("evenodd");
  }
  ctx.translate(p.x, p.y);
  ctx.rotate(Number(item.angle ?? 0));
  ctx.translate(-p.x, -p.y);
  ctx.globalAlpha = Number(item.opacity ?? 100) / 100;
  if (options.erasing?.has(item.id) || options.erasing?.has(String(item.containerId ?? ""))) ctx.globalAlpha *= 0.22;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(0.25, Number(item.strokeWidth ?? 2));
  if (item.strokeStyle === "dashed") ctx.setLineDash([10, 7]);
  if (item.strokeStyle === "dotted") ctx.setLineDash([1, 6]);
  const color = String(item.strokeColor ?? "#263750");
  ctx.strokeStyle =
    options.dark &&
    !item.containerId &&
    (!item.backgroundColor || item.backgroundColor === "transparent") &&
    /^#(263750|334155|1[eE]1[eE]1[eE]|000000|000)$/.test(color)
      ? "#edf1fa"
      : color;
  ctx.fillStyle = "transparent";
  ctx.fillStyle = String(item.backgroundColor ?? "transparent");
  if (fileCard(item)) paintFile(ctx, item, options.fileViews?.pending(item) ? "pending" : options.fileViews?.of(item), options.english);
  else if (item.type === "text") drawText(ctx, item);
  else if (item.type === "image") {
    const image = options.images?.get(String(item.fileId));
    if (image?.naturalWidth) {
      ctx.translate(p.x, p.y);
      if (Array.isArray(item.scale)) ctx.scale(Number(item.scale[0]) < 0 ? -1 : 1, Number(item.scale[1]) < 0 ? -1 : 1);
      const source = imageSource(item, image.naturalWidth, image.naturalHeight);
      if (source) ctx.drawImage(image, source.x, source.y, source.width, source.height, -item.width / 2, -item.height / 2, item.width, item.height);
    } else shape(ctx, item);
  } else if (Array.isArray(item.points)) drawPath(ctx, item, options);
  else {
    shape(ctx, item);
    if (whiteboardWindowNote(item)) {
      const k = Math.min(1, item.width / 120, item.height / 96);
      ctx.translate(item.x, item.y);
      ctx.scale(k, k);
      ctx.fillStyle = "rgba(40,45,65,.10)";
      ctx.fillRect(0, 31, item.width / k, 1);
      if (options.window?.id !== item.id || !options.window.inside) {
        for (const [index, color] of ["#ff6059", "#ffbd44", "#29c840"].entries()) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(16 + index * 18, 16, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    if (item.type === "embeddable" && options.print) {
      ctx.fillStyle = "#334155";
      ctx.textAlign = "center";
      ctx.font = "500 18px " + boardFont;
      ctx.fillText(whiteboardWebAddress(item.link)?.host ?? "https://", p.x, p.y, Math.max(1, item.width - 16));
    }
    if (item.type === "frame" && item.name) {
      ctx.fillStyle = "#78869e";
      ctx.font = "14px " + boardFont;
      ctx.fillText(String(item.name), item.x, item.y - 6);
    }
  }
  ctx.restore();
}

/** @param ctx - Scene-space context. @param elements - Scene stack. @param options - Presentational state. @param viewport - Optional visible scene extent. */
export function paint(ctx: CanvasRenderingContext2D, elements: readonly Item[], options: PaintOptions, viewport?: Box): void {
  const labels = captionIndex(elements);
  let clipped = false;
  for (const item of viewport ? candidates(elements,viewport,boxOf) : elements) {
    if (options.print && item.type === "frame" && isRegion(item)) continue;
    if (options.window?.minimized && item.containerId === options.window.id) continue;
    if (item.isDeleted || (viewport && !intersects(boxOf(item), viewport))) continue;
    // Adjacent pen marks share the same world-space eraser sweep. End the clip before
    // the next protected layer so the original paint order and its colors remain intact.
    if (options.inkClip) {
      const erase = item.type === "freedraw" && !item.locked;
      if (erase && !clipped) {
        ctx.save();
        ctx.clip(options.inkClip, "evenodd");
      } else if (clipped && !erase) ctx.restore();
      clipped = erase;
    }
    drawItem(ctx, item, options, item.type === "line" || item.type === "arrow" ? labels.get(item.id) : undefined);
  }
  if (clipped) ctx.restore();
}
