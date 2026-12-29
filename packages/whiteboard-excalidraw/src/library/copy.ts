import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { v4 as uuid } from "uuid";

/**
 * Copy one independent group including the bindings that stay within the selection.
 * @param elements - Restored library item, not live scene elements.
 * @param dx - Translation in scene units.
 * @param dy - Translation in scene units.
 * @returns Detached elements with new identities and no references into the source drawing.
 */
export function copyShapes(elements: readonly ExcalidrawElement[], dx: number, dy: number): ExcalidrawElement[] {
  const ids = new Map(elements.map(item => [item.id, uuid()]));
  const groups = new Map<string, string>();
  // Resolve all targets before walking text containers, frames and either end of an arrow.
  return structuredClone(elements).map(element => {
    const { id, x, y, groupIds, frameId, boundElements } = element;
    const copy = {
      ...element, id: ids.get(id)!, x: x + dx, y: y + dy, index: null, updated: Date.now(),
      groupIds: groupIds.map(group => {
        if (!groups.has(group)) groups.set(group, uuid());
        return groups.get(group)!;
      }),
      frameId: frameId ? ids.get(frameId) ?? null : null,
      boundElements: boundElements?.filter(item => ids.has(item.id)).map(item => ({ ...item, id: ids.get(item.id)! })) ?? null,
    };
    if (copy.type === "text" && copy.containerId) copy.containerId = ids.get(copy.containerId) ?? null;
    if (copy.type === "line" || copy.type === "arrow") {
      for (const key of ["startBinding", "endBinding"] as const) {
        const target = copy[key];
        if (target) copy[key] = ids.has(target.elementId) ? { ...target, elementId: ids.get(target.elementId)! } : null;
      }
    }
    return copy;
  });
}
