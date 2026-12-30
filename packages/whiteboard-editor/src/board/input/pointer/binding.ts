import { beginInk, holdLine, penPosition } from "./ink";
import { cellAt } from "./writing";
import { inLoop } from "./lasso";
import { editKnot } from "./polyline";
import { duplicate,groups } from "../../model/objects";
import { pick } from "../../model/geometry";
import { pointerTrail } from "../trail";
import { scenePoint } from "../../model/geometry";
import type { Point } from "../../model/types";
import type { Board } from "../../session";
import { bindNavigation, doubleTap } from "./navigation";
import { canvasPoint } from "../coordinates";
import { releasePoint, trackContacts } from "./tracking";
import { finish } from "../finish";
import { beginPinch } from "../pinch";
import { previewDrag, startDrag } from "../gestures";
import type { Drag, Handle } from "../types";

/** @param board - Live drawing session. */
export function bindPointer(board: Board): void {
  const trail = pointerTrail(board);
  const hold = holdLine(board, previewDrag);
  const { canvas, root } = board,
    touches = new Map<number, Point>();
  let owner: string | undefined,
    initialSelection: Set<string> | undefined,
    pinch: ReturnType<typeof beginPinch> | undefined,
    drag: Drag | undefined,
    pan: Point | undefined,
    space = false;
  /** @param e - Viewport event. @returns Local CSS point independent of pixel ratio. */
  function local(e: MouseEvent): Point {
    return canvasPoint(canvas, { x: e.clientX, y: e.clientY });
  }
  /** Abort the transient operation without changing history. */
  function reset(): void {
    if(strokePage)board.registry.emit("strokeEnd",{pageId:strokePage,at:board.win.performance.now(),cancelled:true});
    strokePage=undefined;
    hold.cancel();
    pinch = undefined;
    initialSelection = undefined;
    drag = undefined;
    pan = undefined;
    board.dragging = false;
    board.erasing = undefined;
    board.pixelErase = undefined;
    board.marquee = undefined;
    board.lasso = undefined;
    board.previewCopies = undefined;
    board.guides=[];
    if (!board.editing) board.preview = undefined;
    delete root.dataset.drag;
    canvas.style.removeProperty("cursor");
    board.draw();
  }
  const tap = doubleTap(board);
  let tapStart = 0;
  let strokePage:string|undefined;
  const contacts = trackContacts(board, move, up, event => {
    if (touches.has(event.pointerId)) board.cancel();
  });
  board.cancel = () => {
    tap();
    contacts.stop();
    trail.clear();
    board.pendingPath=undefined;
    touches.clear();
    owner = undefined;
    reset();
  };
  root.addEventListener("keydown", event => {
    if (event.code === "Space" && event.target === root) {
      space = true;
      event.preventDefault();
      if (!board.fixedViewport) root.dataset.pan = "";
    }
  });
  root.addEventListener("keyup", event => {
    if (event.code === "Space") {
      space = false;
      delete root.dataset.pan;
    }
  });
  root.addEventListener("blur", () => {
    space = false;
    delete root.dataset.pan;
  });

  canvas.onpointerdown = board.handles.onpointerdown = event => {
    if (event.button === 2 || board.composing) return;
    if (event.ctrlKey && event.button === 0 && /Mac/.test(board.win.navigator.platform)) return;
    event.preventDefault();
    // A pen can replace an uncommitted touch. A resting finger must never
    // replace a stroke, trigger a long press or participate in its cancellation.
    if (owner === "touch" && event.pointerType === "pen") {
      if (initialSelection && board.selected !== initialSelection) board.select(initialSelection);
      board.cancel();
    }
    if (touches.size >= 2 || (touches.size && (owner !== "touch" || event.pointerType !== "touch"))) {
      event.stopImmediatePropagation();
      return;
    }
    // Use the comparison camera before dismissal restores the drawing viewport.
    if (board.inspectSource && !touches.size && event.button === 0 && event.isPrimary &&
        !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && !space) {
      const hit = pick(board.scene.elements, scenePoint(board.camera, local(event)), 5 / board.camera.k);
      if (hit && board.inspectSource(hit.id)) {
        tap();
        return;
      }
    }
    owner = event.pointerType;
    if (owner === "pen" && !board.penDetected) {
      board.penDetected = true;
    }
    tapStart = event.timeStamp;
    if (owner !== "touch" || touches.size || (board.tool !== "selection" && !board.loop) || space) tap();
    root.focus({ preventScroll: true });
    board.closePanel();
    const pos = local(event),
      p = scenePoint(board.camera, pos);
    if(!board.readOnly && event.altKey && board.tool==="selection" && editKnot(board,p)) { owner=undefined;return; }
    contacts.start();
    canvas.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, pos);
    if (touches.size > 1) {
      trail.clear();
      if (initialSelection && board.selected !== initialSelection) board.select(initialSelection);
      // Cancel any provisional touch stroke and release both contacts. A remaining
      // finger must not start panning or complete a mark on a fixed worksheet.
      if (board.fixedViewport) return board.cancel();
      reset();
      board.dragging = true;
      root.dataset.drag = "pinch";
      pinch = beginPinch(board.camera, touches);
      return;
    }
    const navigate = owner === "touch" && (board.pen.penOnly ?? board.penDetected) &&
      (board.tool === "freedraw" || board.tool === "eraser");
    if (navigate || board.readOnly || board.tool === "hand" || event.button === 1 || space) {
      if (board.fixedViewport) return board.cancel();
      trail.clear();
      board.dragging = true;
      root.dataset.drag = "pan";
      pan = pos;
      return;
    }
    if (board.tool === "laser" || board.tool === "eraser") trail.move(pos, true, true);
    if (board.tool === "laser") {
      root.dataset.drag = "laser";
      return;
    }
    if (owner === "touch") initialSelection = board.selected;
    const handle = (event.target as HTMLElement).dataset.handle as Handle | undefined;
    if (board.tool==="selection" && event.metaKey) {
      const hit=pick(board.scene.elements,p,4/board.camera.k);
      if(hit && groups(hit).length){board.innerGroup=groups(hit)[0];board.select([hit.id]);}
    }
    drag = startDrag(board, p, event.shiftKey, handle);
    if (drag.mode === "draw" && drag.item?.type === "freedraw" && board.registry.addWritingAreas.size) {
      const cell = cellAt(board.registry.addWritingAreas.values(), p);
      if (!cell) {
        // Keep contact ownership until release, without starting an undoable stroke or a second touch gesture.
        drag = undefined;
        return;
      }
      drag.writingArea = cell;
    }
    drag.constrain = event.shiftKey;
    if (drag.mode === "move" && event.altKey && !board.selection.some(item => item.locked)) {
      drag.copies = duplicate(board.selection, { x: 0, y: 0 });
      board.previewCopies = new Set(drag.copies.map(item => item.id));
    }
    if(drag.item?.type==="freedraw" && drag.mode==="draw" && (board.registry.listens("strokeStart") || board.registry.listens("strokeEnd"))){
      strokePage=board.book.current.id;
      board.registry.emit("strokeStart",{pageId:strokePage,at:board.win.performance.now()});
    }
    if (drag.mode === "draw" && drag.item?.type === "freedraw") beginInk(drag, event, board.pen.tilt);
    board.dragging = true;
    root.dataset.drag = drag.mode;
    if (drag.mode === "bend" || drag.mode === "move") canvas.style.cursor = "grabbing";
    if (drag.mode === "resize") canvas.style.cursor = (drag.handle ?? "se") + "-resize";
    if (drag.mode === "erase" || board.tool === "freedraw") previewDrag(board, drag, p);
  };
  canvas.onpointermove = event => {
    if(!touches.size && board.pendingPath){
      board.pendingPath.hover=scenePoint(board.camera,local(event));
      board.draw();
    }
    if (!touches.size && board.loop) {
      canvas.style.cursor = inLoop(board.loop, scenePoint(board.camera, local(event))) ? "grab" : "";
    }
    if (!touches.size) move(event);
  };
  /** @param event - Captured gesture or local hover. */
  function move(event: PointerEvent): void {
    const previous = touches.get(event.pointerId);
    if (touches.size && !previous) return;
    const tracking = (board.tool === "laser" || board.tool === "eraser") && !space && !pan && touches.size < 2;
    if (!previous && !tracking) return;
    if (drag?.inkEnded) return;
    const pos = drag && (drag.clock || drag.pressures || drag.motion || drag.mode === "erase")
      ? penPosition(canvas, board.camera, drag, event) : local(event);
    if (tracking) trail.move(pos, !!previous, false, event);
    if (!previous) return;
    touches.set(event.pointerId, pos);
    if (pinch) {
      board.camera = pinch();
      board.draw();
    } else if (pan) {
      board.camera.fitted = false;
      delete board.camera.preferredZoom;
      board.camera.x += pos.x - pan.x;
      board.camera.y += pos.y - pan.y;
      trail.clear();
      pan = pos;
      board.draw();
    } else if (drag) {
      drag.constrain=event.shiftKey;
      const point = scenePoint(board.camera, pos);
      if (drag.item?.type === "freedraw" && board.pen.straighten) hold.move(drag, point);
      previewDrag(board, drag, point);
    }
  }
  /** @param event - Release belonging to this board only. */
  function up(event: PointerEvent): void {
    const previous = touches.get(event.pointerId);
    if (!previous) return;
    touches.delete(event.pointerId);
    board.dragging = false;
    if (root.dataset.drag === "laser" || drag?.mode === "erase") {
      const end = local(event);
      // Lifting after a pause must not recreate a laser trail that already faded.
      if (drag?.mode === "erase" || end.x !== previous.x || end.y !== previous.y) trail.move(end, true);
      if (board.tool === "laser" || event.pointerType === "touch") trail.move(undefined);
    }
    if (!touches.size) {
      owner = undefined;
      contacts.stop();
    }
    const end = local(event);
    const candidate = event.pointerType === "touch" && event.timeStamp - tapStart < 320 &&
      drag && !drag.moved && (drag.mode === "move" || drag.mode === "marquee");
    if (drag) {
      const last = scenePoint(board.camera, previous);
      const point = releasePoint(drag.start, last, scenePoint(board.camera, end), board.camera.k);
      const same=drag.constrain===event.shiftKey;
      drag.constrain=event.shiftKey;
      if(board.pendingPath)board.pathFinished=event.timeStamp;
      if (drag.motion) drag.motion.time = event.timeStamp;
      if (drag.clock) drag.clock.now = event.timeStamp;
      finish(board, drag, point, same && drag.moved && point.x === last.x && point.y === last.y);
      if(strokePage)board.registry.emit("strokeEnd",{pageId:strokePage,at:board.win.performance.now(),cancelled:false});
      strokePage=undefined;
    } else if (pan) {
      board.camera.x += end.x - pan.x;
      board.camera.y += end.y - pan.y;
    }
    const activate = candidate && !drag?.moved;
    reset();
    // A second touch or a long press abandons the previous tap. Focus the input only after releasing capture.
    tap(event.timeStamp, activate ? end : undefined);
    if (touches.size === 1) {
      root.dataset.drag = "pan";
      pan = touches.values().next().value;
      board.dragging = true;
    }
  }
  canvas.onpointerleave = () => { if (!touches.size) trail.move(undefined); };
  bindNavigation(board, local, () => touches.size > 0);
}
