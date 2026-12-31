import type { Item } from "../model/types";
import type { WhiteboardFileResolution, WhiteboardFileTone } from "./types";
import type { FileView } from "./views";

const tones: Record<WhiteboardFileTone, readonly [string | undefined, string]> = {
  neutral: [undefined, "#62708a"],
  warning: ["#fdf0da", "#80480a"],
  danger: ["#fbe6e6", "#a02a30"]
};

/** Shown in place of the content, in Chinese and English. */
const unread: Record<WhiteboardFileResolution["status"] | "static", readonly [string, string]> = {
  static: ["在原工作区查看", "View in the original workspace"],
  ready: ["", ""],
  missing: ["找不到这份文件", "File not found"],
  denied: ["没有权限查看", "No permission to view"],
  unavailable: ["暂时无法预览", "Preview unavailable"]
};

/** @param ctx - Context with the target font. @param text - Host text. @param width - Available width. @param lines - Maximum rows. @returns Rows ending with an ellipsis when shortened. */
export function fileText(ctx: Pick<CanvasRenderingContext2D, "measureText">, text: string, width: number, lines: number): string[] {
  const rows: string[] = [];
  let rest = [...text.replace(/\s+/gu, " ").trim()];
  while (rest.length && rows.length < lines) {
    const last = rows.length === lines - 1;
    let count = rest.length;
    if (ctx.measureText(rest.join("")).width > width) {
      let low = 1, high = rest.length;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (ctx.measureText(rest.slice(0, middle).join("") + (last ? "…" : "")).width <= width) low = middle;
        else high = middle - 1;
      }
      count = low;
    }
    rows.push(rest.slice(0, count).join("").trimEnd() + (last && count < rest.length ? "…" : ""));
    rest = rest.slice(count);
    while (rest[0] === " ") rest.shift();
  }
  return rows;
}

/** @param ctx - Card context. @param x - Left. @param y - Top of a 32 px tile. */
function documentGlyph(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = "#e4edff";
  ctx.beginPath();
  ctx.roundRect(x, y, 32, 32, 8);
  ctx.fill();
  ctx.strokeStyle = "#335fba";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 9, y + 7);
  ctx.lineTo(x + 18, y + 7);
  ctx.lineTo(x + 23, y + 12);
  ctx.lineTo(x + 23, y + 25);
  ctx.lineTo(x + 9, y + 25);
  ctx.closePath();
  ctx.moveTo(x + 18, y + 7);
  ctx.lineTo(x + 18, y + 12);
  ctx.lineTo(x + 23, y + 12);
  ctx.moveTo(x + 13, y + 18);
  ctx.lineTo(x + 19, y + 18);
  ctx.stroke();
}

/** @param ctx - Card context clipped to its outline. @param image - Authorized first page. @param width - Card width. @param height - Card height. @returns Remaining text area. */
function thumbnail(ctx: CanvasRenderingContext2D, image: ImageBitmap, width: number, height: number) {
  const above = height > width * 0.8;
  const w = above ? width : Math.min(width * 0.44, Math.max(width * 0.3, (height * image.width) / image.height));
  const h = above ? height - 92 : height;
  ctx.fillStyle = "#f2f5f9";
  ctx.fillRect(0, 0, w, h);
  const scale = w / image.width, full = image.height * scale;
  // A page starts at its top. A shorter image, such as a slide, stays whole in the middle.
  if (full >= h) ctx.drawImage(image, 0, 0, image.width, h / scale, 0, 0, w, h);
  else ctx.drawImage(image, 0, (h - full) / 2, w, full);
  ctx.fillStyle = "#dfe5ee";
  if (above) ctx.fillRect(0, h - 1, w, 1);
  else ctx.fillRect(w - 1, 0, 1, h);
  return above ? { x: 14, y: h + 10, width: w - 28 } : { x: w + 14, y: 14, width: width - w - 28 };
}

/** @param ctx - Rotated scene coordinates. @param item - Card bounds. @param view - Only provided to the interactive surface, or "pending" before the first reading. @param english - Active language. */
export function paintFile(ctx: CanvasRenderingContext2D, item: Item, view?: FileView | "pending", english = false): void {
  const { x, y, width, height } = item;
  const scale = Math.min(width / 272, height / 120);
  if (scale <= 0) return;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const w = width / scale, h = height / scale;
  const pending = view === "pending", live = pending ? undefined : view;
  const ready = live?.resolution.status === "ready" ? live.resolution : undefined;
  ctx.fillStyle = ready || pending ? "#ffffff" : "#f7faff";
  ctx.strokeStyle = ready || pending ? "#cbd4e1" : "#a6bbdb";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 10);
  ctx.fill();
  ctx.save();
  ctx.clip();
  const image = ready && live?.image;
  const pageArea = image ? thumbnail(ctx, image, w, h) : undefined;
  if (!pageArea) documentGlyph(ctx, 16, 15);
  const textArea = pageArea ?? { x: 59, y: 15, width: w - 75 };
  if (pending) {
    ctx.fillStyle = "#e9edf3";
    for (const [y, share] of [[22, 0.6], [73, 0.9]] as const) {
      ctx.beginPath();
      ctx.roundRect(y === 22 ? textArea.x : 17, y, textArea.width * share, 10, 5);
      ctx.fill();
    }
    ctx.restore();
    outline(ctx, w, h);
    return;
  }
  // Static thumbnails and exports get an inert label, never a live title or fragment.
  const label = english ? "File reference" : "文件引用";
  ctx.fillStyle = "#233755";
  ctx.font = `600 ${pageArea ? 15 : 16}px system-ui, sans-serif`;
  const title = fileText(ctx, ready?.title ?? label, textArea.width, pageArea ? 2 : 1);
  title.forEach((row, i) => ctx.fillText(row, textArea.x, textArea.y + (pageArea ? 14 : 22) + i * 20));
  const message = unread[live?.resolution.status ?? "static"][english ? 1 : 0];
  const body = pageArea ? { x: textArea.x, y: textArea.y + 14 + title.length * 20 } : { x: 17, y: 73 };
  ctx.fillStyle = "#546983";
  ctx.font = `${pageArea ? 13 : 14}px system-ui, sans-serif`;
  const [summary] = fileText(ctx, ready ? (ready.summary ?? "") : message, pageArea ? textArea.width : w - 34, 1);
  if (summary) ctx.fillText(summary, body.x, body.y);
  footer(ctx, ready, { x: body.x, y: h - 18, width: pageArea ? textArea.width : w - 34 }, english);
  ctx.restore();
  outline(ctx, w, h);
}

/** @param ctx - Card context. @param width - Card width. @param height - Card height. */
function outline(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 10);
  ctx.stroke();
}

/** @param ctx - Card context. @param ready - Authorized content. @param at - Baseline and width. @param english - Active language. */
function footer(
  ctx: CanvasRenderingContext2D,
  ready: Extract<FileView["resolution"], { status: "ready" }> | undefined,
  at: { x: number; y: number; width: number },
  english: boolean
): void {
  ctx.font = "12px system-ui, sans-serif";
  const badge = ready?.badge, [background, color] = tones[badge?.tone ?? "neutral"];
  const fallback = ready ? "" : english ? "External file" : "外部文件";
  const [text] = fileText(ctx, badge?.label ?? fallback, at.width - (background ? 14 : 0), 1);
  if (!text) return;
  if (background) {
    ctx.fillStyle = background;
    ctx.beginPath();
    ctx.roundRect(at.x, at.y - 14, ctx.measureText(text).width + 14, 20, 5);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.fillText(text, at.x + (background ? 7 : 0), at.y);
}
