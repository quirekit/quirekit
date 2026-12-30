import { recordContour } from "../render/brushes/portable";
import { commitErase } from "./erase";
import { extendPath,finishPath } from "./pointer/polyline";
import { finishLasso } from "./pointer/lasso";
import { fileCard } from "../files/reference";
import { marqueeHit } from "./marquee";
import { insideFrame } from "../model/bindings/frames";
import { extent, pick } from "../model/geometry";
import { expand, updateScene } from "../model/scene";
import type { Item, Point } from "../model/types";
import type { Board } from "../session";
import { editAddress } from "../web/layer";
import { drawing, previewDrag } from "./gestures";
import { recordedStroke } from "./pointer/record";
import { clipStroke } from "./pointer/writing";
import { editText } from "./text";
import type { Drag } from "./types";

/** @param board - Workspace. @param drag - Finished gesture. @param point - Release position. @param sampled - The preview already represents the final position. */
export function finish(board: Board, drag: Drag, point: Point, sampled = false): void {
  if (!sampled) previewDrag(board, drag, point);
  const preview = board.preview;
  board.preview = undefined;
  if(drag.toggle && !drag.moved){
    const group=expand(board.scene.elements,new Set([drag.toggle]),board.innerGroup);
    board.select([...board.selected].filter(id=>!group.has(id)));
    return;
  }
  if(drag.copies && preview && drag.moved){
    board.commitCopies(preview, drag.copies.map(item => item.id));
    return;
  }
  if (board.tool === "lasso" && drag.mode === "marquee") return finishLasso(board, drag);
  if (board.tool === "text" && drag.mode !== "resize") {
    if (drag.mode === "move" && drag.moved) {
      if (preview) board.commit(preview);
      return;
    }
    const box = extent(drag.start, point);
    const fixed = drag.mode === "draw" && box.width * board.camera.k > 10;
    const target = drag.mode === "move" ? drag.item : !drag.moved ? pick(board.scene.elements, drag.start, 0) : undefined;
    const host = target && !target.locked && !fileCard(target) && ["text","rectangle","diamond","ellipse","line","arrow"].includes(target.type)
      ? target : undefined;
    editText(board, fixed ? box : drag.start, host, false, fixed ? box.width : undefined);
    return;
  }
  if (drag.mode === "erase") {
    if (board.pen.partial) commitErase(board);
    else if (drag.removed.size) board.commit(updateScene(board.scene, [], drag.removed), []);
  } else if (drag.mode === "marquee" && board.marquee) {
    const hits = board.scene.elements.filter(item => marqueeHit(item, board.marquee!));
    const multiple = board.tool === "multi";
    board.select([...(multiple && !drag.additive ? [] : board.selected), ...hits.map(e => e.id)]);
    if (multiple) board.choose("selection");
  } else if (drag.mode === "marquee" && board.tool === "multi") {
    const item = pick(board.scene.elements, point, 4 / board.camera.k);
    if (!item) board.select([]);
    else if (!board.selected.has(item.id)) board.select([...board.selected, item.id]);
    else {
      const group = expand(board.scene.elements, new Set([item.id]));
      board.select([...board.selected].filter(id => !group.has(id)));
    }
  } else if (drag.mode === "draw") {
    const created = recordContour(drawing(board, drag, point), board.registry.addInkRenderers);
    const item = drag.writingArea ? clipStroke(created, drag.writingArea) : created;
    if (!item) return board.draw();
    if(item.isDeleted){board.warn(board.t("无法创建图形","Could not create shape"));board.draw();return;}
    if (board.tool === "note") {
      editText(board, point, item, true);
      return;
    }
    if (["arrow", "line"].includes(item.type) && (!drag.moved || board.pendingPath)) {
      extendPath(board,drag.item!,point);
      if(drag.moved)finishPath(board);
      return;
    }
    const changes: Item[] = [item];
    if (item.type === "frame")
      for (const child of board.scene.elements) {
        if (child.frameId || child.isDeleted || child.locked || child.type === "frame") continue;
        if (insideFrame(child, item))
          changes.push({ ...child, frameId: item.id });
      }
    const pen = item.type === "freedraw";
    const next = pen ? recordedStroke(board.scene, item, drag) : updateScene(board.scene, changes);
    board.commit(next, pen ? [] : [item.id], board.tool);
    if (!pen) board.choose("selection");
    if (item.type === "embeddable") editAddress(board, item);
  } else if (preview) board.commit(preview);
}
