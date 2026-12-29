import type { Item } from "./types";
import { layoutText } from "./objects";
import type { Board } from "../session";
import { updateScene } from "./scene";

const shared = ["strokeColor", "opacity"];
const text = ["fontFamily", "fontSize", "lineHeight", "textAlign", "verticalAlign"];
const line = ["strokeWidth", "strokeStyle", "roughness"];
const fill = ["backgroundColor", "fillStyle", "roundness"];

/** @param item - Target object. @returns Transferable attributes. Never copy identities, paths, links, or bindings. */
function fields(item: Item): string[] {
  if (item.type === "image") return ["opacity"];
  if (item.type === "text") return [...shared, ...text];
  if (item.type === "line" || item.type === "arrow") return [...shared, ...line, "startArrowhead", "endArrowhead"];
  return [...shared, ...line, ...fill];
}

/** @param target - New object or explicit paste target. @param source - Remembered paint values. @returns Restyled geometry. */
export function styled(target: Item, source?: Partial<Item>): Item {
  if (!source) return target;
  const next = { ...target };
  for (const key of fields(target)) if (source[key] !== undefined) next[key] = source[key];
  return next.type === "text" && !next.containerId ? layoutText(next) : next;
}

/** @param board - Tool owner. @param item - Object whose changed presentation becomes the tool default. */
export function remember(board: Board, item: Item): void {
  if (item.containerId || !["rectangle", "ellipse", "diamond", "line", "text", "arrow"].includes(item.type)) return;
  const values: Partial<Item> = {};
  for (const key of fields(item)) if (item[key] !== undefined) values[key] = item[key];
  board.defaults.set(item.type, values);
  board.styleVersion++;
}

/** @param board - Workspace. @returns Selection or the tool's detached preset; changing a preset never creates a shape. */
export function targets(board: Board): Item[] {
  if (board.selected.size) return board.selection;
  const preset = board.preset;
  return preset && board.tool === preset.type ? [styled(preset, board.defaults.get(preset.type))] : [];
}

/** @param board - Workspace. @param change - Style-only transformation. */
export function applyStyle(board: Board, change: (item: Item) => Item): void {
  const items = targets(board);
  if (board.readOnly || !items.length || items.some((item) => item.locked)) return;
  const changed = items.map(change);
  for (const item of changed) remember(board, item);
  if (board.selected.size) board.commit(updateScene(board.scene, changed));
  else board.refresh();
}

/** @param board - Current workspace. @param paste - Apply remembered style instead of sampling. */
export function transferStyle(board: Board, paste: boolean): void {
  const first = board.selection[0];
  if (!first) return;
  if (!paste) {
    board.styleSample = Object.fromEntries(fields(first).map((key) => [key, first[key]]));
    board.refresh();
  } else if (board.styleSample) applyStyle(board, (item) => styled(item, board.styleSample));
}
