import type { Item } from "../model/types";
import type { WhiteboardFileResolution } from "./types";

/** @param ctx - Rotated scene coordinates. @param item - Card bounds. @param live - Only provided to the interactive surface. @param english - Active language. */
export function paintFile(ctx: CanvasRenderingContext2D, item: Item, live?: WhiteboardFileResolution, english = false): void {
  const { x, y, width, height } = item;
  const scale = Math.min(width / 272, height / 120);
  if (scale <= 0) return;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const w = width / scale,
    h = height / scale;
  ctx.fillStyle = "#f7faff";
  ctx.strokeStyle = "#a6bbdb";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = "#e4edff";
  ctx.beginPath();
  ctx.roundRect(16, 15, 32, 32, 8);
  ctx.fill();
  ctx.strokeStyle = "#335fba";
  ctx.beginPath();
  ctx.moveTo(25, 22);
  ctx.lineTo(34, 22);
  ctx.lineTo(39, 27);
  ctx.lineTo(39, 40);
  ctx.lineTo(25, 40);
  ctx.closePath();
  ctx.moveTo(34, 22);
  ctx.lineTo(34, 27);
  ctx.lineTo(39, 27);
  ctx.moveTo(29, 33);
  ctx.lineTo(35, 33);
  ctx.stroke();
  // Static thumbnails and exports get an inert label, never a live title or fragment.
  const ready = live?.status === "ready" ? live : undefined;
  const label = english ? "File reference" : "文件引用";
  const message =
    live && !ready ? (english ? "Preview unavailable" : "预览不可用") : english ? "View in the original workspace" : "在原工作区查看";
  ctx.fillStyle = "#233755";
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText(ready?.title.slice(0, 28) ?? label, 59, 37, w - 75);
  ctx.fillStyle = "#546983";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText(ready ? ready.summary?.slice(0, 36) || label : message, 17, 73, w - 34);
  ctx.fillStyle = "#355aa1";
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillText(ready ? label + "  ·  " + ready.revision : english ? "External file" : "外部文件", 17, h - 18, w - 34);
}
