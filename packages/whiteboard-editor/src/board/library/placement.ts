import { clickCenter } from "./spacing";
import { canvasPoint } from "../input/coordinates";
import { area, center, scenePoint } from "../model/geometry";
import { selectionViewport } from "../model/viewport";
import { centered } from "../model/objects";
import { updateScene } from "../model/scene";
import type { Point } from "../model/types";
import { paint } from "../render/paint";
import type { Board } from "../session";
import { node } from "../ui/dom";
import type { Asset } from "./types";

/** @param board - Receiving workspace. @param event - Current pointer. @returns Shared preview and release hit, including blocked positions. */
function placementAt(board: Board, event: PointerEvent) {
  const { canvas, panel } = board;
  if (!canvas.isConnected) return;
  const { clientX: x, clientY: y } = event;
  const point = canvasPoint(canvas, { x, y });
  if (point.x < 0 || point.y < 0 || point.x >= canvas.clientWidth || point.y >= canvas.clientHeight) return;
  const root = canvas.getRootNode() as Document | ShadowRoot;
  const target = root.elementFromPoint(x, y);
  if (panel && target === panel) {
    // Allow a small overlap with the gallery's outer padding, never its controls or a toolbar behind it.
    const rect = panel.getBoundingClientRect();
    const edge = Math.min(x - rect.left, rect.right - x, y - rect.top, rect.bottom - y);
    return { point, allowed: edge < 12 && root.elementsFromPoint(x, y)[1] === canvas };
  }
  return { point, allowed: target === canvas };
}

/** @param board - Receiving workspace. @param event - Release event. @returns Final position even when the next preview frame is still pending. */
export function dropPoint(board: Board, event: PointerEvent): Point | undefined {
  const hit = placementAt(board, event);
  return hit?.allowed ? hit.point : undefined;
}

/** @param board - Receiving workspace. @param entry - Reusable source. @param point - Explicit canvas-local drop center, omitted for regular activation. */
export function insertAsset(board: Board, entry: Asset, point?: Point): void {
  if (board.readOnly || board.dragging || board.composing || board.lifetime.signal.aborted) return;
  const additions = centered(entry.elements, point ? scenePoint(board.camera, point) : clickCenter(board, entry.elements));
  board.choose("selection");
  const next = updateScene(board.scene, additions);
  board.commit(
    next,
    additions.map(item => item.id)
  );
  // Only a click may reframe an oversized template. A drop has already chosen its screen position.
  if (point || board.scene !== next) return;
  const box = area(additions), view = selectionViewport(board.midpoint);
  const half = box.height * board.camera.k / 2;
  if (box.width * board.camera.k > view.width || board.midpoint.y - half < view.y || board.midpoint.y + half > view.y + view.height)
    board.fit(additions);
}

/** @param board - Current camera and theme. @param entry - Source artwork. @returns One raster for the gesture, moved without repainting the document. */
export function placementPreview(board: Board, entry: Asset) {
  const preview = node(board, "canvas", "qk-board-placement");
  const hint = node(board, "span", "qk-board-drop-hint", board.t("松开取消", "Release to cancel"));
  preview.setAttribute("aria-hidden", "true");
  const box = area(entry.elements),
    pivot = center(box);
  let scale = 0;
  /** Draw only the part that can enter the viewport, with a bounded backing store for large imported groups. */
  function rasterize(): void {
    scale = board.camera.k;
    const width = Math.min(board.root.clientWidth * 2, Math.ceil(box.width * scale) + 32);
    const height = Math.min(board.root.clientHeight * 2, Math.ceil(box.height * scale) + 32);
    const ratio = Math.min(board.win.devicePixelRatio || 1, 2048 / Math.max(width, height));
    preview.width = Math.max(1, Math.round(width * ratio));
    preview.height = Math.max(1, Math.round(height * ratio));
    preview.style.width = width + "px";
    preview.style.height = height + "px";
    const ctx = preview.getContext("2d")!;
    ctx.translate(preview.width / 2, preview.height / 2);
    ctx.scale((scale * preview.width) / width, (scale * preview.height) / height);
    ctx.translate(-pivot.x, -pivot.y);
    paint(ctx, entry.elements, { inks: board.registry.addInkRenderers,  dark: board.dark });
  }
  preview.hidden = hint.hidden = true;
  board.root.append(preview, hint);
  let frame = 0;
  let latest: PointerEvent;
  /** Check the newest position before moving either pass-through overlay. */
  function draw(): void {
    frame = 0;
    const hit = placementAt(board, latest);
    const width = board.canvas.clientWidth;
    preview.hidden = !hit;
    hint.hidden = !hit || hit.allowed;
    if (!hit) return;
    const { point } = hit;
    if (scale !== board.camera.k) rasterize();
    preview.style.transform = "translate(" + point.x + "px," + point.y + "px) translate(-50%,-50%)";
    if (!hit.allowed) {
      const x = Math.max(68, Math.min(width - 68, point.x));
      const y = point.y < 52 ? point.y + 34 : point.y - 34;
      hint.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
    }
  }
  return {
    /** @param event - Most recent captured pointer. */
    move(event: PointerEvent): void {
      latest = event;
      if (!frame) frame = board.win.requestAnimationFrame(draw);
    },
    /** Release the layer even if cancelled before the first frame. */
    remove(): void {
      board.win.cancelAnimationFrame(frame);
      preview.remove();
      hint.remove();
    }
  };
}
