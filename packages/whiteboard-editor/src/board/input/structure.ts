import { whiteboardBindingId } from "@quirekit/whiteboard";
import { groups, layoutText, duplicate, createItem, connect } from "../model/objects";
import { arrange } from "../model/arrange";
import { area, center } from "../model/geometry";
import { updateScene } from "../model/scene";
import type { Board } from "../session";
import type { Item } from "../model/types";

/** @param items - Selected objects. @returns A single compatible text/host pair, or undefined. */
export function bindingPair(items: readonly Item[]) {
  if (items.length !== 2) return;
  const label = items.find((e) => e.type === "text");
  const target = items.find((e) => ["rectangle", "ellipse", "diamond", "arrow", "line"].includes(e.type));
  if (label && target && (!label.containerId || label.containerId === target.id)) return { label, target };
}

/** @param board - Selection owner. @param action - A structural selection command. @returns Whether this module owned the action. */
export function structure(board: Board, action: string): boolean {
  const items = board.selection;
  if (action === "flipX" || action === "flipY") board.commit(updateScene(board.scene, arrange(items, action)));
  else if (action === "bindText" || action === "unbindText") {
    const pair = bindingPair(items);
    if (!pair) return true;
    const { target, label } = pair;
    const bound = action === "bindText";
    const next = bound
      ? layoutText({ ...label, containerId: target.id, textAlign: "center", verticalAlign: "middle" }, target)
      : { ...label, containerId: null, autoResize: false, groupIds: [] };
    board.commit(updateScene(board.scene, [next]), [bound ? target.id : label.id]);
  } else if (action === "inside") {
    const first = items.find((e) => !e.containerId);
    if (first) {
      board.innerGroup = groups(first).at(-1);
      board.select([first.id]);
    }
  } else if (action === "outside") {
    board.innerGroup = undefined;
    board.select(board.selected);
  } else return false;
  return true;
}

/** @param board - Active scene. @param key - Direction key. @param create - Insert a connected neighbor instead of navigating. */
export function neighbor(board: Board, key: string, create: boolean): void {
  const nodes = board.selection.filter((e) => !e.containerId);
  const item = nodes[0];
  if (nodes.length !== 1 || !item || !["rectangle", "ellipse", "diamond"].includes(item.type)) return;
  const x = key === "arrowright" ? 1 : key === "arrowleft" ? -1 : 0,
    y = key === "arrowdown" ? 1 : key === "arrowup" ? -1 : 0;
  const p = center(item);
  if (create) {
    if (item.locked) return;
    const node = duplicate([item], { x: x * (item.width + 90), y: y * (item.height + 90) })[0]!;
    const edge = connect(createItem("arrow", p), item, node);
    board.commit(updateScene(board.scene, [node, edge]), [node.id]);
    return;
  }
  const linked = new Set<string>();
  for (const line of board.scene.elements) {
    if (line.isDeleted || line.type !== "arrow") continue;
    const a = whiteboardBindingId(line.startBinding),
      b = whiteboardBindingId(line.endBinding);
    if (a === item.id && b) linked.add(b);
    if (b === item.id && a) linked.add(a);
  }
  let nearest: Item | undefined,
    best = Infinity;
  for (const other of board.scene.elements) {
    if (!linked.has(other.id) || other.isDeleted) continue;
    const q = center(area([other])),
      dx = q.x - p.x,
      dy = q.y - p.y;
    const d = dx * x + dy * y,
      cost = d + Math.abs(dx * y - dy * x) * 2;
    if (d > 0 && cost < best) {
      nearest = other;
      best = cost;
    }
  }
  if (nearest) board.select([nearest.id]);
}
