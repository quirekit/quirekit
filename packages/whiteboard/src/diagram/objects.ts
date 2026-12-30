import { whiteboardRecord } from "../validation";
import { placeLabel, putNode, touchElement } from "./elements";
import { whiteboardNoteTape } from "./notes";
import type { DiagramElement, WhiteboardDiagramNode, WhiteboardObjectEdit } from "./types";

/** @param items - Isolated proposal. @param request - Geometry of an existing object without a diagram-node representation. */
export function editObject(items: Map<string, DiagramElement>, request: WhiteboardObjectEdit): void {
  const item = items.get(request.id);
  if (!item || item.isDeleted || item.locked) throw new Error("白板对象不存在或已锁定");
  const file = whiteboardRecord(item.customData) && item.customData.quirekitKind === "file";
  const path = ["line", "freedraw", "arrow"].includes(item.type);
  if (!file && !path && !["embeddable", "image", "frame"].includes(item.type)) throw new Error("请通过节点参数编辑普通图形与便签");
  if (item.type === "arrow" && (item.startBinding || item.endBinding)) throw new Error("请移动连线绑定的节点");
  if (path && (request.width !== undefined || request.height !== undefined)) throw new Error("手绘和线条仅支持移动");
  if (request.x === undefined && request.y === undefined && request.width === undefined && request.height === undefined)
    throw new Error("请提供要修改的位置或尺寸");
  const dx = (request.x ?? item.x) - item.x,
    dy = (request.y ?? item.y) - item.y;
  for (const field of ["x", "y", "width", "height"] as const) if (request[field] !== undefined) item[field] = request[field];
  touchElement(item);
  if (dx || dy)
    for (const child of items.values()) {
      if (child.isDeleted || (child.containerId !== item.id && child.frameId !== item.id)) continue;
      if (child.locked) throw new Error("关联对象已锁定");
      child.x += dx;
      child.y += dy;
      touchElement(child);
    }
}

/**
 * @param items - Isolated native scene.
 * @param node - Described node command.
 * @param index - Auto-placement ordinal.
 * @param tape - Matching decoration before applying the patch.
 * @param fit - Allow new automatically positioned shapes to grow to their label.
 */
export function editNode(items: Map<string, DiagramElement>, node: WhiteboardDiagramNode, index: number, tape?: DiagramElement, fit = false): void {
  const original = items.get(node.id);
  const metadata = whiteboardRecord(original?.customData) ? original.customData : {};
  if (original?.locked || metadata.quirekitKind === "file" || metadata.quirekitKind === "noteTape" || original?.containerId)
    throw new Error("请选择可编辑的图形或便签主体");
  const note = metadata.quirekitKind === "note";
  if (node.noteStyle && ((!note && original) || (node.shape && node.shape !== "rectangle"))) throw new Error("便签样式只能用于便签");
  const label = original && [...items.values()].find(e => !e.isDeleted && e.containerId === node.id);
  if (label?.locked || tape?.locked) throw new Error("便签或文字已锁定");
  putNode(items, node.noteStyle && !original ? { width: 212, height: 150, fill: "#ffed9b", ...node } : node, index);
  const paper = items.get(node.id)!;
  const caption = items.get(label?.id ?? node.id + ":label");
  if (fit && !original && caption?.containerId === paper.id) {
    // Keep the text rectangle inside the shape, including sloping sides.
    const factor = paper.type === "diamond" ? 2 : paper.type === "ellipse" ? 1.5 : 1;
    if (!node.width) paper.width = Math.max(paper.width, factor * (caption.width + 32));
    if (!node.height) paper.height = Math.max(paper.height, factor * (caption.height + 24));
    placeLabel(caption, paper);
  }
  if (!note && !node.noteStyle) return;
  const restyled = node.noteStyle !== undefined;
  if (restyled) {
    paper.customData = { ...metadata, quirekitKind: "note", noteStyle: node.noteStyle! };
    paper.strokeColor = "transparent";
  }
  if (caption?.containerId === paper.id) placeLabel(caption, paper);
  // Text edits must leave an existing customized strip untouched.
  if (!restyled && (!tape || [node.x, node.y, node.width, node.height].every(value => value === undefined))) return;
  if (restyled && node.noteStyle !== "tape") {
    if (tape) items.delete(tape.id);
    return;
  }
  const id = tape?.id ?? node.id + ":tape";
  if (!tape && items.has(id)) throw new Error("便签胶带 ID 冲突");
  if (!Array.isArray(paper.groupIds) || !paper.groupIds.length) {
    const group = node.id + ":group";
    if ([...items.values()].some(item => Array.isArray(item.groupIds) && item.groupIds.includes(group)))
      throw new Error("便签分组 ID 冲突");
    paper.groupIds = [group];
    if (caption?.containerId === paper.id) caption.groupIds = [group];
  }
  const strip = whiteboardNoteTape(paper, id);
  if (tape) {
    Object.assign(tape, { x: strip.x, y: strip.y, width: strip.width, height: strip.height });
    touchElement(tape);
  } else items.set(id, strip);
}
