import { appendInkPoint, inkStroke } from "./pointer/ink";
import { endPoint,grid,movement } from "./pointer/snap";
import { styled } from "../model/styles";
import { applyBrush,brushes } from "../model/brush";
import { finishInk } from "../extensions/ink";
import { projectElement } from "../extensions/elements";
import { whiteboardNoteTape } from "@quirekit/whiteboard";
import { bendLine, connector, knotAt } from "../model/connector";
import { styleArrow } from "../model/arrows";
import { inLoop } from "./pointer/lasso";
import { eraseAlong } from "./erase";
import { area, center, extent, hit, pick, rotate } from "../model/geometry";
import { connect, createItem, stroke, transform } from "../model/objects";
import { updateScene } from "../model/scene";
import { previewCells } from "../render/mask";
import type { Item, Point } from "../model/types";
import type { Board } from "../session";
import { hitGrip, resizeItems } from "./pointer/resize";
import type { Drag, Handle } from "./types";

/** @param board - Workspace. @param point - Scene hit location. @returns A connector endpoint target. */
function target(board: Board, point: Point): Item | undefined {
  const items = board.scene.elements;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]!;
    if (["ellipse", "diamond", "rectangle"].includes(item.type) && hit(item, point, 10 / board.camera.k)) return item;
  }
}

/** @param board - Workspace. @param drag - Drawing gesture. @param point - Current scene point. @returns Provisional object. */
export function drawing(board: Board, drag: Drag, point: Point): Item {
  point=endPoint(board,drag,point);
  const item = drag.item!,
    p = drag.start;
  const spec=board.registry.addTools.get(board.tool);
  if(spec && board.registry.addElements.has(spec.element)) {
    try{return projectElement(board,spec.element,p,point,spec.data,item.id);}
    catch {return {...item,isDeleted:true};}
  }
  if (item.type === "freedraw") {
    appendInkPoint(drag, point, board.camera.k);
    return finishInk(inkStroke(drag, board.pen),board);
  }
  if (item.type === "arrow" || item.type === "line") {
    const a = target(board, p),
      b = target(board, point),
      line = stroke(item, [p, point]);
    return item.type === "arrow" ? connect(line, a, a === b ? undefined : b, board.scene.elements) : line;
  }
  if (!drag.moved) return { ...item, x: p.x - item.width / 2, y: p.y - item.height / 2 };
  const box = extent(p, point),
    min = item.type === "embeddable" ? 136 : 12;
  return { ...item, ...box, width: Math.max(min, box.width), height: Math.max(min, box.height) };
}

/** @param board - Workspace. @param p - Start scene point. @param shift - Extend selection. @param handle - Explicit resize grip. @returns Gesture ownership. */
export function startDrag(board: Board, p: Point, shift: boolean, handle?: Handle): Drag {
  const drag: Drag = { start: p, points: [p], mode: "draw", moved: false, removed: new Set() };
  if (inLoop(board.loop, p)) return { ...drag, mode: "move" };
  if (board.tool === "lasso" || board.tool === "multi") return { ...drag, mode: "marquee", additive: shift };
  if (handle && board.selected.size && !board.selection.some(item => item.locked)) return { ...drag, mode: "resize", handle };
  if (board.tool === "eraser") {
    drag.mode = "erase";
    return drag;
  }
  if (board.tool !== "selection" && board.tool !== "text") {
    if(board.tool!=="freedraw")drag.start=grid(board,p);
    const spec=board.registry.addTools.get(board.tool);
    drag.item = createItem(spec && board.registry.addElements.has(spec.element)?"rectangle":board.tool, drag.start);
    if (["arrow", "line", "freedraw", "rectangle", "ellipse", "diamond"].includes(board.tool)) drag.item.strokeColor = board.ink;
    if (board.tool === "frame")
      drag.item.name = board.t("分组框", "Frame") + " " + (1 + board.scene.elements.filter(e => e.type === "frame" && !e.isDeleted).length);
    if (board.tool === "note") drag.item.customData = { quirekitKind: "note", noteStyle: board.noteStyle };
    if (board.tool === "arrow") drag.item = styleArrow(drag.item, board.arrowStyle);
    if (board.tool === "arrow") drag.item.strokeWidth = board.lineWidth;
    if (board.tool !== "note") drag.item = styled(drag.item,board.defaults.get(drag.item.type));
    if (board.tool === "freedraw") drag.item = applyBrush(drag.item, brushes.find(b=>b===board.brush)??'pen', board.nib);
    return drag;
  }
  if (board.tool === "text") {
    const item = pick(board.scene.elements, p, 4 / board.camera.k);
    if (item?.type === "text" && !item.locked) {
      drag.mode = "move";
      drag.item = item;
      board.select([item.id]);
    } else {
      board.select([]);
      drag.item = createItem("text", p);
      drag.item.strokeColor = board.ink;
    }
    return drag;
  }
  const selected = board.selection,
    box = area(selected),
    margin = 13 / board.camera.k;
  const unlocked = selected.length && !selected.some(item => item.locked);
  const line = unlocked && connector(selected);
  if (line && !shift) {
    const knot = knotAt(line, p, margin);
    if (knot !== undefined) return { ...drag, mode: "bend", knot, item: line };
  }
  const grip = unlocked && !line ? hitGrip(box, p, board.camera.k) : undefined;
  if (grip) return { ...drag, mode: "resize", handle: grip };
  if (unlocked && !line && Math.hypot(p.x - box.x - box.width / 2, p.y - box.y + 26 / board.camera.k) < margin) drag.mode = "rotate";
  else {
    const item = pick(board.scene.elements, p, 4 / board.camera.k);
    if (!item) {
      if (!shift) board.select([]);
      drag.mode = "marquee";
    } else {
      if (shift && board.selected.has(item.id)) {
        drag.toggle=item.id;
      } else if (!board.selected.has(item.id)) board.select(shift ? [...board.selected, item.id] : [item.id]);
      drag.mode = "move";
    }
  }
  return drag;
}

/** @param board - Workspace. @param drag - Pointer operation. @param point - Current scene location. @returns Updated selection objects. */
function manipulated(board: Board, drag: Drag, point: Point): Item[] {
  const items = drag.copies ?? board.selection,
    box = area(items),
    p = center(box);
  const delta = { x: point.x - drag.start.x, y: point.y - drag.start.y };
  if (drag.mode === "bend") return [bendLine(drag.item!, drag.knot!, delta, board.scene.elements, p => target(board, p))];
  if (drag.mode === "rotate") {
    const raw = Math.atan2(point.y - p.y, point.x - p.x) + Math.PI / 2;
    const angle=items.length===1?Number(items[0]!.angle??0):0;
    const radians = drag.constrain ? Math.round((raw+angle)*12/Math.PI)*Math.PI/12-angle : raw;
    return items.map(item => {
      const before = center(area([item])),
        after = rotate(before, p, radians);
      return { ...transform(item, { x: after.x - before.x, y: after.y - before.y }), angle: Number(item.angle ?? 0) + radians };
    });
  }
  if (drag.mode === "resize") return resizeItems(items, drag, delta);
  const offset=movement(board,drag,delta);
  return items.map(item => {
    const next = transform(item, offset);
    if (item.type === "arrow" && items.length === 1) {
      next.startBinding = null;
      next.endBinding = null;
    }
    return next;
  });
}

/** @param board - Workspace. @param drag - Active gesture. @param point - Scene position. */
export function previewDrag(board: Board, drag: Drag, point: Point): void {
  if (Math.hypot(point.x - drag.start.x, point.y - drag.start.y) * board.camera.k > 3) drag.moved = true;
  if (drag.mode === "erase") {
    eraseAlong(board, drag, point);
    return;
  } else if (drag.mode === "draw") {
    // Never project a click-sized default during the initial pointer jitter.
    if (!drag.moved && drag.item?.type !== "freedraw") return;
    if (drag.item?.type === "text") {
      board.marquee = extent(drag.start, point);
      board.draw();
      return;
    }
    const item = drawing(board, drag, point);
    if (drag.writingArea) previewCells.set(item, drag.writingArea);
    const elements = [...board.scene.elements, item];
    if (board.tool === "note" && board.noteStyle === "tape") elements.push(whiteboardNoteTape(item, item.id + ":preview"));
    board.preview = { ...board.scene, elements };
  } else if (drag.moved && drag.mode === "marquee" && board.tool === "lasso") {
    const last=drag.points.at(-1)!;
    if(Math.hypot(last.x-point.x,last.y-point.y)*board.camera.k>3)drag.points.push(point);
    board.lasso=drag.points;
  } else if (drag.moved && drag.mode === "marquee") board.marquee = extent(drag.start, point);
  else if (drag.moved && board.selected.size && !board.selection.some(item => item.locked)) {
    board.preview = updateScene(board.scene, manipulated(board, drag, point));
  }
  board.draw();
}
