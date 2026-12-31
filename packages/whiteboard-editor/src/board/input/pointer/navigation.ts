import { cropImage } from "../../ui/format/crop";
import { groups, sticky } from "../../model/objects";
import { fileCard } from "../../files/reference";
import { hit, pick, scenePoint, zoomAt } from "../../model/geometry";
import type { Point } from "../../model/types";
import type { Board } from "../../session";
import { editAddress } from "../../web/layer";
import { editText } from "../text";

/** @param board - Active workspace. @param point - Confirmed double click or tap in scene coordinates. */
function activateAt(board: Board, point: Point): void {
  if ((!board.readOnly && board.tool !== "selection" && !board.loop) || board.editing) return;
  const item = pick(board.scene.elements, point, 4 / board.camera.k);
  if (board.loop) {
    // A gap owns movement but is never a text insertion point. Drill into an actual member only.
    if (!item || !board.selected.has(item.id)) return;
    board.choose("selection");
  }
  if (item && fileCard(item)) return void board.sources.open(item);
  if (board.readOnly || item?.locked || (item && !hit(item, point, 8 / board.camera.k) && item.type !== "rectangle")) return;
  if (item && !sticky(item) && groups(item).length && !board.innerGroup) {
    board.innerGroup=groups(item).at(-1);
    board.select([item.id]);
    return;
  }
  if(item?.type==="image")return cropImage(board,item);
  if (!item) board.choose("text");
  if (item?.type === "embeddable") editAddress(board, item);
  else if (!item || ["rectangle", "diamond", "ellipse", "text", "arrow", "line"].includes(item.type)) editText(board, point, item);
}

/** @param board - Active workspace. @returns Recognition of two short, stationary taps on the same target. */
export function doubleTap(board: Board) {
  let last: { at: number; position: Point; id: string | undefined; scene: Board["scene"] } | undefined;
  return (at?: number, position?: Point) => {
    const previous = last;
    last = undefined;
    if (!position || at === undefined || board.editing || (board.tool !== "selection" && !board.loop)) return;
    const point = scenePoint(board.camera, position);
    const id = pick(board.scene.elements, point, 4 / board.camera.k)?.id;
    if (previous && previous.scene === board.scene && id === previous.id && at - previous.at < 380 &&
        Math.hypot(position.x - previous.position.x, position.y - previous.position.y) < 18)
      activateAt(board, point);
    else last = { at, position, id, scene: board.scene };
  };
}

/** @param board - Workspace. @param local - CSS point on the canvas. @param busy - Whether a contact already owns the camera. */
export function bindNavigation(board: Board, local: (event: MouseEvent) => Point, busy: () => boolean): void {
  const { canvas } = board;
  canvas.ondblclick = event => {
    event.preventDefault();
    if (board.tool === "freedraw") {
      event.stopPropagation();
      return;
    }
    if(board.pathFinished && event.timeStamp-board.pathFinished<100)return;
    activateAt(board, scenePoint(board.camera, local(event)));
  };
  // Let the surrounding document scroll naturally across an embedded worksheet.
  if (board.fixedViewport) return;
  // Wheel deltas are CSS pixels after normalization. Momentum often contains perfectly vertical
  // samples in the middle of a diagonal scroll, so direction can never select the zoom mode.
  let gestureScale = 0;
  /** @param event - Wheel or gesture. @returns True for the canvas and floating controls without their own scroll surface. */
  function owns(event: Event): boolean {
    const target = event.target as Element;
    if (target === canvas) return true;
    if (target.closest("[role=listbox],[role=menu],dialog,[role=dialog],.qk-board-panel,.qk-board-reel")) return false;
    const rail = target.closest(".qk-board-tool-rail");
    if (rail && (rail.scrollHeight > rail.clientHeight || rail.scrollWidth > rail.clientWidth)) return false;
    return !!target.closest(".qk-board-bar,.qk-board-handles,.qk-board-web:not([data-expanded]),.qk-board-note-window");
  }
  board.root.addEventListener(
    "wheel",
    event => {
      if (!owns(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (board.dragging || busy() || gestureScale) return;
      board.dismissContext?.();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
      const dx = event.deltaX * unit,
        dy = event.deltaY * unit;
      if (event.ctrlKey) {
        const factor = Math.exp(-dy * 0.009);
        if (!Number.isFinite(factor) || factor <= 0) return;
        board.camera = zoomAt(board.camera, local(event), factor);
      } else {
        const sideways = event.shiftKey && !dx;
        board.camera.fitted = false;
        delete board.camera.preferredZoom;
        board.camera.x -= sideways ? dy : dx;
        board.camera.y -= sideways ? 0 : dy;
      }
      board.draw();
    },
    { passive: false, capture: true }
  );

  // WebKit supplies cumulative gesture scales. Direct two-finger contacts already belong to the pointer tracker.
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    board.root.addEventListener(
      type,
      event => {
        if (!owns(event) && !gestureScale) return;
        event.preventDefault();
        event.stopPropagation();
        const gesture = event as MouseEvent & { scale: number };
        if (type === "gestureend" || board.dragging || busy()) {
          gestureScale = 0;
          return;
        }
        if (!Number.isFinite(gesture.scale) || gesture.scale <= 0) return;
        if (type === "gesturestart") board.dismissContext?.();
        else if (gestureScale) {
          board.camera = zoomAt(board.camera, local(gesture), gesture.scale / gestureScale);
          board.draw();
        }
        gestureScale = gesture.scale;
      },
      { passive: false, capture: true }
    );
  }
}
