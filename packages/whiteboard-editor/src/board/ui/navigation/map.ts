import { paint as drawScene } from "../../render/paint";
import { area } from "../../model/geometry";
import type { Board } from "../../session";
import { node } from "../dom";

/** @param board - Local viewport. @returns Projection painter and explicit visibility toggle. */
export function overviewMap(board: Board) {
  const map = node(board, "canvas", "qk-board-map");
  map.width = 336;
  map.height = 200;
  map.hidden = true;
  map.tabIndex = 0;
  let x = 0,
    y = 0,
    k = 1;
  const base = node(board, "canvas");
  base.width = map.width;
  base.height = map.height;
  let previous: typeof board.scene | undefined;
  let dark = board.dark;
  /** Invalidate only when a new resource is ready or when hiding the map. */
  function invalidate(): void {
    previous = undefined;
  }
  /** Update only the camera indicator while the page remains immutable. */
  function paint(): void {
    if (map.hidden) return;
    map.setAttribute("aria-label", board.t("小地图", "Minimap"));
    const scene = board.scene;
    if (previous !== scene || dark !== board.dark) {
      dark = board.dark;
      previous = scene;
      const bounds = area(scene.elements);
      k = Math.min(304 / Math.max(1, bounds.width), 168 / Math.max(1, bounds.height));
      x = (336 - bounds.width * k) / 2 - bounds.x * k;
      y = (200 - bounds.height * k) / 2 - bounds.y * k;
      const surface = base.getContext("2d")!;
      surface.clearRect(0, 0, 336, 200);
      // Reuse the actual path, crop and type projection. A line's bounding box can cover unrelated objects.
      surface.save();
      surface.setTransform(k, 0, 0, k, x, y);
      drawScene(surface, scene.elements, { images: board.images, dark, print: true });
      surface.restore();
    }
    const ctx = map.getContext("2d")!,
      c = board.camera,
      mid = board.midpoint;
    ctx.clearRect(0, 0, 336, 200);
    ctx.drawImage(base, 0, 0);
    const left = x - (c.x * k) / c.k,
      top = y - (c.y * k) / c.k,
      w = (mid.x * 2 * k) / c.k,
      h = (mid.y * 2 * k) / c.k;
    ctx.fillStyle = "#416aff21";
    ctx.strokeStyle = "#416aff";
    ctx.lineWidth = 3;
    ctx.fillRect(left, top, w, h);
    ctx.strokeRect(left, top, w, h);
  }
  /** @param event - Captured pointer projected from miniature pixels into the scene. */
  function go(event: PointerEvent): void {
    if (board.dragging || board.editing) return;
    const rect = map.getBoundingClientRect(),
      mid = board.midpoint,
      zoom = board.camera.k;
    board.camera = {
      k: zoom,
      x: mid.x - ((((event.clientX - rect.left) * 336) / rect.width - x) * zoom) / k,
      y: mid.y - ((((event.clientY - rect.top) * 200) / rect.height - y) * zoom) / k
    };
    board.draw();
  }
  map.onpointerdown = (event) => {
    if (event.button !== 0) return;
    map.setPointerCapture(event.pointerId);
    go(event);
  };
  map.onpointermove = (e) => {
    if (map.hasPointerCapture(e.pointerId)) go(e);
  };
  map.onkeydown = (e) => {
    if (e.key === "Escape") {
      map.hidden = true;
      invalidate();
      board.root.focus({ preventScroll: true });
    } else if (e.key.startsWith("Arrow")) {
      const delta = 64;
      board.camera = {
        k: board.camera.k,
        x: board.camera.x + (e.key === "ArrowLeft" ? delta : e.key === "ArrowRight" ? -delta : 0),
        y: board.camera.y + (e.key === "ArrowUp" ? delta : e.key === "ArrowDown" ? -delta : 0)
      };
      board.draw();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return {
    invalidate,
    paint,
    visible: () => !map.hidden,
    toggle: () => {
      if (!map.isConnected) board.root.append(map);
      map.hidden = !map.hidden;
      if (map.hidden) invalidate();
      else paint();
    }
  };
}
