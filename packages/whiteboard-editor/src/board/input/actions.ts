import { recognizeInk } from "../model/ink/recognize";
import { locatePassage, promptPassage } from "../extensions/passages";
import { regionTarget, isRegion, markRegion } from "../model/regions";
import { vectorImage } from "../files/vector";
import { structure } from "./structure";
import { transferStyle } from "../model/styles";
import { textWidth } from "../model/text/width";
import { reorder } from "../model/layers";
import { v4 as uuid } from "uuid";
import { whiteboardMaximumBytes } from "@quirekit/whiteboard";
import { createItem } from "../model/objects";
import { updateScene, validated } from "../model/scene";
import type { Item, Point } from "../model/types";
import type { Board } from "../session";

/** @param board - Workspace. @param change - Object style or geometry operation. @param locked - Allow explicit unlock. */
export function modify(board: Board, change: (item: Item) => Item, locked = false): void {
  const selected = board.selection;
  if (!selected.length || (!locked && selected.some(item => item.locked))) return;
  board.commit(updateScene(board.scene, selected.map(change)));
}

/** @param board - Workspace whose active page should be selected. */
export function selectAll(board: Board): void {
  board.port.commands.selectAll!();
}

/** @param board - Active workspace. @param action - Selection command. */
export function selectionAction(board: Board, action: string): void {
  const selected = board.selection;
  if (!selected.length || board.readOnly) return;
  if (action === "recognizeInk" && !board.fixedViewport && selected.length === 1) {
    const shape = recognizeInk(selected[0]!);
    if (!shape) return board.warn(board.t("未识别出直线、矩形、椭圆或菱形", "No line, rectangle, ellipse or diamond detected"));
    if (!board.registry.addTools.has(shape.type)) return board.warn(board.t("未安装该图形工具", "This shape tool is unavailable"));
    const before = board.scene;
    board.commit(updateScene(before, [shape]), [shape.id]);
    if (before !== board.scene) board.choose("selection");
    return;
  }
  if (action === "locateSource") return locatePassage(board, selected[0]);
  if (action === "linkedText") return promptPassage(board);
  if(action==="comment")return board.services.workshop?.open(board);
  const locked = selected.some(e => e.locked);
  if (action === "lock") {
    modify(board, e => ({ ...e, locked: !locked }), true);
    if (board.loop) board.choose("selection");
    return;
  }
  if (locked || structure(board,action)) return;
  if (action === "copyStyle" || action === "pasteStyle") return transferStyle(board,action === "pasteStyle");
  if (action === "autoWidth") return modify(board, item => item.type === "text" && !item.containerId ? textWidth(item) : item);
  if (action === "region") {
    const part = regionTarget(selected);
    if (part) board.commit(updateScene(board.scene, [markRegion(part, !isRegion(part))]));
    return;
  }
  if (action === "delete" || action === "duplicate" || action === "group" || action === "ungroup") {
    if (board.port.commands[action+"Selection"]!() && action === "delete") board.sources.removed(selected);
    return;
  }
  if (action === "front" || action === "back" || action === "raise" || action === "lower") {
    const elements = reorder(board.scene.elements, board.selected, action);
    if (elements !== board.scene.elements) board.commit({ ...board.scene, elements });
  }
  if (action === "rotate") modify(board, item => ({ ...item, angle: Number(item.angle ?? 0) + Math.PI / 12 }));
}

/** @param board - Live workspace. @param file - Selected, dropped or pasted image. @param point - Scene placement. @param signal - Optional file picker lifetime. */
export async function insertImage(board: Board, file: File, point: Point, signal?: AbortSignal): Promise<void> {
  if (board.readOnly) return;
  const base = board.scene;
  if(file.type==="image/svg+xml" || /\.svg$/i.test(file.name)){
    try{file=await vectorImage(board.owner,file);}
    catch {board.warn(board.t("无法插入此 SVG，请使用静态图形","Use a static SVG without external resources."));return;}
  }
  if (!/^image\/(png|webp|gif|jpeg)$/.test(file.type)) {
    board.warn(
      board.t(
        "请通过导入功能打开白板文件，或拖入 PNG、JPEG、GIF、WebP 图片",
        "Use Import for board files, or drop a PNG, JPEG, GIF or WebP image."
      )
    );
    return;
  }
  try {
    if (file.size > whiteboardMaximumBytes) throw new Error("image");
    const dataURL = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    const image = board.owner.createElement("img");
    image.src = dataURL;
    await image.decode();
    if (board.readOnly || board.lifetime.signal.aborted || signal?.aborted || base !== board.scene) return;
    const id = uuid(),
      k = Math.min(1, 480 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = image.naturalWidth * k,
      height = image.naturalHeight * k;
    const item = {
      ...createItem("image", point),
      fileId: id,
      status: "saved",
      scale: [1, 1],
      width,
      height,
      x: point.x - width / 2,
      y: point.y - height / 2
    };
    const files = { ...base.files, [id]: { id, dataURL, mimeType: file.type, created: Date.now() } };
    const scene = validated(updateScene({ ...base, files }, [item]));
    if (new Blob([JSON.stringify(scene)]).size > whiteboardMaximumBytes) throw new Error("size");
    board.choose("selection");
    board.commit(scene, [item.id]);
  } catch {
    if (!signal?.aborted) board.warn(board.t("无法插入图片，请检查格式和大小", "Check the image format and file size."));
  }
}

/** @param board - Workspace. @param dx - Horizontal offset. @param dy - Vertical offset. */
export function nudge(board: Board, dx: number, dy: number): void {
  board.port.commands.moveSelection!({dx,dy});
}
