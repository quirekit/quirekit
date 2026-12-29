import { v4 as uuid } from "uuid";
import { createCommandPort, type CommandBatch, type Intent } from "@quirekit/whiteboard-core";
import { duplicate, groupingAction, groups, transform } from "../model/objects";
import { expand, updateScene, validated } from "../model/scene";
import type { Item, Scene, Tool } from "../model/types";
import type { Board } from "../session";
import { openPanel } from "./panels";
import { projectElement } from "./elements";
import type { ContentCommands } from "./types";

const edits = [
  "selectAll",
  "selectObjects",
  "groupSelection",
  "ungroupSelection",
  "duplicateSelection",
  "deleteSelection",
  "moveSelection",
  "insertElement"
] satisfies (keyof ContentCommands)[];

/** @param items - Editable candidates. @param command - Shared operation. @param arg - Scene displacement.
 * @returns A proposed edit or rejection. */
function change(items: Item[], command: string, arg: unknown): Intent | false {
  if (!items.length || items.some((item) => item.locked)) return false;
  if (command === "deleteSelection") return { remove: items.map((e) => e.id), select: [] };
  if (command === "duplicateSelection") {
    const upsert = duplicate(items, { x: 24, y: 24 });
    return { upsert, select: upsert.map((e) => e.id) };
  }
  if (command === "moveSelection") {
    const { dx, dy } = arg as Parameters<ContentCommands["moveSelection"]>[0];
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || (!dx && !dy)) return false;
    if (items.some((item) => Math.abs(item.x + dx) > 1e7 || Math.abs(item.y + dy) > 1e7)) return false;
    return { upsert: items.map((item) => transform(item, { x: dx, y: dy })) };
  }
  const group = command === "groupSelection";
  if (groupingAction(items) !== (group ? "group" : "ungroup")) return false;
  const id = uuid();
  return {
    upsert: items.map((item) => ({ ...item, groupIds: group ? [...groups(item), id] : groups(item).slice(0, -1) }))
  };
}

/** @param scene - Current candidate. @param ids - Editable scope. @param intent - Detached plugin proposal.
 * @returns Repaired candidate, rejecting edits to locked or out-of-scope objects. */
function apply(scene: Scene, ids: Set<string>, intent: Intent): Scene {
  const changes = intent.upsert ?? [],
    remove = new Set(intent.remove);
  if (!changes.length && !remove.size) return scene;
  const old = new Map(scene.elements.map((item) => [item.id, item]));
  const touched = new Set<string>();
  for (const id of [...remove, ...changes.map((e) => e.id)]) {
    const item = old.get(id);
    if (touched.has(id) || (item ? !ids.has(id) || item.locked || item.isDeleted : remove.has(id)))
      throw new Error("invalid target");
    touched.add(id);
  }
  return validated(updateScene(scene, changes, remove));
}

/** @param board - Session. @param batch - Single command or chain. @param check - Validate without publishing.
 * @returns Success only after all steps accept the previous candidate. */
function execute(board: Board, batch: CommandBatch, check: boolean): boolean {
  const original = board.scene;
  let scene = original,
    ids = board.selected;
  // No operation in this phase changes the live selection, not even a preceding selectAll.
  try {
    for (const [name, args] of batch) {
      const custom = board.registry.addCommands.get(name);
      const items = scene.elements.filter((e) => !e.isDeleted && ids.has(e.id));
      let intent: Intent | false;
      if (custom) {
        intent = structuredClone(
          custom({ pageId: board.book.current.id, selection: structuredClone(items) }, ...(args as never[]))
        );
      } else if (name === "selectAll") intent = { select: scene.elements.filter((e) => !e.isDeleted).map((e) => e.id) };
      else if (name === "selectObjects") intent = { select: args[0] as string[] };
      else if (name === "insertElement") {
        const [key, input] = args as unknown as Parameters<ContentCommands["insertElement"]>;
        const element = projectElement(board, key, input.start, input.end, input.data);
        intent = { upsert: [element], select: [element.id] };
      } else intent = change(items, name, args[0]);
      if (!intent || !(intent.upsert?.length || intent.remove?.length || Array.isArray(intent.select))) return false;
      if (custom || name === "insertElement") scene = apply(scene, ids, intent);
      else if (intent.upsert || intent.remove) scene = updateScene(scene, intent.upsert ?? [], new Set(intent.remove));
      if (intent.select !== undefined) {
        const live = new Set(scene.elements.filter((e) => !e.isDeleted).map((e) => e.id));
        if (!Array.isArray(intent.select) || intent.select.some((id) => !live.has(id))) return false;
        ids = expand(scene.elements, new Set(intent.select), board.innerGroup);
      } else if (intent.remove?.length)
        ids = new Set(scene.elements.filter((item) => ids.has(item.id)).map((item) => item.id));
    }
    if (scene !== original && check) board.book.checkEdit(scene);
  } catch {
    return false;
  }
  if (board.scene !== original || board.lifetime.signal.aborted || board.readOnly) return false;
  if (check) return true;
  // This is the only point where history, collaboration and views can observe the batch.
  if (batch.length === 1 && batch[0]![0] === "duplicateSelection") board.commitCopies(scene, ids);
  else if (scene !== original) board.commit(scene, ids);
  else board.select(ids);
  if (board.scene !== scene) return false;
  if (ids.size && !board.loop && board.tool !== "selection" && board.tool !== "multi") board.choose("selection");
  return true;
}

/** @param board - Session. @param choose - UI owner, including the image file picker.
 * @returns The same command port for extensions, shortcuts and the public API. */
export function bindCommands(board: Board, choose: (tool: Tool) => void) {
  const { registry } = board;
  for (const name of edits) if (registry.addCommands.has(name)) throw new Error("duplicate command: " + name);
  const port = createCommandPort({
    edits: [...edits, ...registry.addCommands.keys()],
    actions: ["openPanel", "setTool", "setBrush", "setStrokeWidth", "undo", "redo"],
    available: () =>
      !(
        board.readOnly ||
        board.editing ||
        board.composing ||
        board.dragging ||
        board.pendingPath ||
        board.lifetime.signal.aborted
      ),
    commit: (batch, check) => execute(board, batch, check),
    action(name, [value], check) {
      if (name === "openPanel") {
        if (typeof value !== "string" || !registry.addPanels.has(value)) return false;
        return check || openPanel(board, value);
      }
      if (name === "undo" || name === "redo") {
        if (!(name === "redo" ? board.book.future : board.book.past).length) return false;
        if (!check) board.history(name === "redo");
      } else if (name === "setTool") {
        if (value === "hand" && board.fixedViewport) return false;
        if (typeof value !== "string" || (!registry.addTools.has(value) && value !== "selection" && value !== "hand"))
          return false;
        if (!check) choose(value);
      } else if (name === "setBrush") {
        if (typeof value !== "string" || !registry.addTools.has("freedraw") || !board.inks.has(value)) return false;
        if (!check) {
          board.brush = value;
          choose("freedraw");
        }
      } else {
        if (
          typeof value !== "number" ||
          !Number.isInteger(value) ||
          value < 1 ||
          value > 24 ||
          !registry.addTools.has("freedraw")
        )
          return false;
        if (!check) {
          board.nib.width = value;
          board.refresh();
        }
      }
      return true;
    }
  });
  for (const { command } of [...registry.addToolbarItems.values(), ...registry.addContextMenuItems.values()]) {
    if (!port.hasCommand(command)) throw new Error("missing command: " + command);
  }
  for (const [key, command] of registry.addKeyboardShortcuts) {
    if (!port.hasCommand(command) || !key.match(/^[A-Z]$/) || board.palette.some((row) => row[4] === key))
      throw new Error("invalid shortcut: " + key);
  }
  return port;
}
