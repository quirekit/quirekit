import { checkRecords } from "../workshop/records";
import { obstacleChanges } from "./bindings/routing";
import { fitCaptions } from "./bindings/captions";
import { assignFrames } from "./bindings/frames";
import { readWhiteboardScene, whiteboardBindingId, WhiteboardError, whiteboardRecord, type WhiteboardScene } from "@quirekit/whiteboard";
import { inkMask } from "./mask";
import { portableReferences } from "../files/reference";
import { connect, groups, layoutText } from "./objects";
import type { Item, Scene } from "./types";

/** @param scene - Single page. Reject invalid ink masks instead of revealing the full original stroke. */
function checkPage(scene: Scene): void {
  checkRecords(scene.quirekitWorkshop);
  for (const item of scene.elements) {
    if (item.type === "freedraw" && whiteboardRecord(item.customData) && "quirekitInkMask" in item.customData && !inkMask(item))
      throw new WhiteboardError("element", "笔迹擦除区域无效");
  }
}

/** @param source - Imported source. @returns Runtime refinement after native identity and geometry checks. */
export function validated(source: unknown): Scene {
  const scene = readWhiteboardScene(source) as Scene;
  checkPage(scene);
  for (const page of scene.quirekitPages?.rest ?? []) checkPage(page.scene as Scene);
  return portableReferences(scene);
}

/** @param items - Scene stack. @param ids - Direct selection. @param inside - Group currently being edited. @returns Selection including groups, frame members and labels. */
export function expand(items: readonly Item[], ids: ReadonlySet<string>, inside?: string): Set<string> {
  const result = new Set(ids);
  const links = new Map<string, string[]>();
  for (const item of items) {
    if (item.isDeleted) continue;
    for (const id of [item.containerId, item.frameId, ...groups(item)])
      if (typeof id === "string") {
        const list = links.get(id) ?? [];
        list.push(item.id);
        links.set(id, list);
      }
  }
  const lookup = new Map(items.map(item => [item.id, item]));
  for (const id of result) {
    const item = lookup.get(id);
    if (!item) continue;
    const hierarchy=groups(item);
    const boundary=inside ? hierarchy.indexOf(inside) : -1;
    for (const key of [id, ...(boundary<0?hierarchy:hierarchy.slice(0,boundary))]) for (const member of links.get(key) ?? []) result.add(member);
  }
  return result;
}

/**
 * Apply one operation to the stable scene. Keep untouched objects shared between history entries.
 * @param base - Prior source.
 * @param changes - Replacements or appended elements in drawing order.
 * @param removed - Identities to delete.
 * @returns Repaired source with no dangling ownership.
 */
export function updateScene(base: WhiteboardScene, changes: readonly Item[], removed: ReadonlySet<string> = new Set()): Scene {
  const items = new Map((base as Scene).elements.map(item => [item.id, item]));
  const changed = new Set<string>();
  const captions: Item[] = [];
  for (const item of changes) {
    const old = items.get(item.id);
    if (item.type === "text" && item.containerId && (!old || old.fontSize !== item.fontSize ||
      old.originalText !== item.originalText || old.text !== item.text || old.lineHeight !== item.lineHeight)) captions.push(item);
    items.set(item.id, item);
    changed.add(item.id);
  }
  for (const id of removed) {
    items.delete(id);
    changed.add(id);
  }
  // Bind after insertion and resize edited containers before connecting their edges.
  assignFrames((base as Scene).elements, items, changed);
  if (captions.length) fitCaptions(captions, items, changed);
  const incoming = new Map<string, { id: string; type: string }[]>();
  /** @param key - Container or shape. @param child - Bound object. */
  function attach(key: string, child: Item): void {
    const list = incoming.get(key) ?? [];
    list.push({ id: child.id, type: child.type });
    incoming.set(key, list);
  }
  const affected=obstacleChanges((base as Scene).elements,items,changed);
  // Recompute affected edges before positioning their labels. Preserve imported manual bends.
  for (const [id, item] of items) {
    if (item.isDeleted) continue;
    if (typeof item.frameId === "string" && removed.has(item.frameId)) items.set(id, { ...item, frameId: null });
    if (item.type !== "arrow" && item.type !== "line") continue;
    const a = whiteboardBindingId(item.startBinding),
      b = whiteboardBindingId(item.endBinding);
    if (a && items.has(a)) attach(a, item);
    if (b && items.has(b)) attach(b, item);
    const rebound=(a && changed.has(a)) || (b && changed.has(b));
    if (rebound || affected(item)) {
      const next = items.get(id)!;
      if (!item.angle) {
        const routed=connect(next, items.get(a ?? ""), items.get(b ?? ""), items.values());
        if(!rebound && routed.x===next.x && routed.y===next.y && JSON.stringify(routed.points)===JSON.stringify(next.points))continue;
        items.set(id,routed);
      }
      else
        items.set(id, {
          ...next,
          startBinding: a && removed.has(a) ? null : item.startBinding ?? null,
          endBinding: b && removed.has(b) ? null : item.endBinding ?? null
        });
      changed.add(id);
    }
  }
  for (const [id, item] of items) {
    if (item.type !== "text" || item.isDeleted || typeof item.containerId !== "string") continue;
    const parent = items.get(item.containerId);
    if (!parent) {
      if (removed.has(item.containerId)) items.delete(id);
      continue;
    }
    attach(parent.id, item);
    if (changed.has(parent.id) || changed.has(id)) {
      items.set(id, { ...layoutText(item, parent), frameId: parent.frameId ?? null });
      changed.add(id);
    }
  }
  const elements: Item[] = [];
  const files = { ...base.files };
  for (let item of items.values()) {
    const links = incoming.get(item.id) ?? [];
    if (!item.isDeleted && JSON.stringify(item.boundElements ?? []) !== JSON.stringify(links)) {
      item = { ...item, boundElements: links };
      changed.add(item.id);
    }
    elements.push(
      changed.has(item.id) ? { ...item, version: Number(item.version ?? 0) + 1, versionNonce: Number(item.versionNonce ?? 0) + 1 } : item
    );
  }
  if (removed.size) {
    const live = new Set(elements.map(item => item.fileId));
    for (const item of (base as Scene).elements)
      if (removed.has(item.id) && typeof item.fileId === "string" && !live.has(item.fileId)) delete files[item.fileId];
  }
  return { ...base, files: removed.size ? files : base.files, elements };
}
