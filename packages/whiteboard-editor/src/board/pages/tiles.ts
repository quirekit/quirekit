import { area, center } from "../model/geometry";
import { paint } from "../render/paint";
import { imagesFor } from "../render/snapshot";
import type { Board } from "../session";
import { glyph } from "../ui/glyphs";
import { reorderTile } from "./reorder";
import { node } from "../ui/dom";
import type { Page } from "./types";

import { whiteboardPdfSize } from "@quirekit/whiteboard";
/** @param board - Host workspace. @param index - Position in the current order. @returns Localized fallback for untitled pages. */
export function pageName(board: Board, index: number): string {
  return board.book.state.pages[index]!.title || board.t("第 " + (index + 1) + " 页", "Page " + (index + 1));
}

/** @param board - Host. @param canvas - Visible local preview. @param page - Immutable page snapshot. */
export function miniature(board: Board, canvas: HTMLCanvasElement, page: Page): void {
  const { scene } = page,
    pdf = board.book.state.pdf,
    index = board.book.state.pages.indexOf(page),
    frame = pdf?.pages[index],
    box = frame ? { x: 0, y: 0, ...whiteboardPdfSize(frame) } : area(scene.elements),
    p = center(box),
    ctx = canvas.getContext("2d")!;
  const k = Math.min((canvas.width - 16) / (box.width || 1), (canvas.height - 16) / (box.height || 1));
  const images = imagesFor(board.owner, scene);
  let ground: HTMLCanvasElement | undefined;
  /** Decode only page-local images. Never mount interactive website content. */
  function draw(): void {
    if (!canvas.isConnected) return;
    ctx.resetTransform();
    ctx.fillStyle = String(scene.appState.viewBackgroundColor ?? "#fff");
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, canvas.width / 2 - p.x * k, canvas.height / 2 - p.y * k);
    if (ground) ctx.drawImage(ground, 0, 0, box.width, box.height);
    paint(ctx, scene.elements, { inks: board.registry.addInkRenderers, images, print: true });
  }
  draw();
  if (frame && pdf)
    void import("../pdf/raster")
      .then(({ paper }) => paper(board.owner, pdf, index, 240))
      .then((image) => {
        if (board.book.state.pages[index] === page) {
          ground = image;
          draw();
        }
      })
      .catch(() => {});
  if (images.size) void Promise.allSettled([...images.values()].map((image) => image.decode())).then(draw);
}

/** @param board - Host. @param index - Ordered position. @param large - Use the overview resolution. @param reordered - Restore an open overview at the moved page. @returns Page button with a deferred preview. */
export function pageTile(
  board: Board,
  index: number,
  large = false,
  reordered?: (index: number) => void
): HTMLButtonElement {
  const tile = node(board, "button", "qk-board-page"),
    canvas = node(board, "canvas");
  tile.type = "button";
  canvas.width = large ? 360 : 172;
  canvas.height = large ? 216 : 104;
  const name = pageName(board, index);
  if (large || !board.options.onControls) tile.title = name;
  tile.setAttribute("aria-label", name);
  tile.setAttribute("aria-current", String(index === board.book.state.active));
  tile.append(canvas, node(board, "span", "", name));
  tile.onclick = () => board.transition(() => board.book.go(index), true);
  if (large && !board.readOnly && !board.book.state.pdf && board.book.state.pages.length > 1) {
    const grip = node(board, "span", "qk-board-page-grip");
    grip.innerHTML = glyph("gripVertical") ?? "";
    grip.title = board.t("拖动排序", "Drag to reorder");
    tile.append(grip);
  }
  reorderTile(board, tile, index, reordered);
  return tile;
}
