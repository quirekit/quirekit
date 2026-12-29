import { groups } from "./objects";
import type { Item } from "./types";

/** @param stack - Bottom to top. @param ids - Expanded selection. @returns Whether any selected layer can move in each direction. */
export function layerRange(stack: readonly Item[], ids: ReadonlySet<string>) {
  let selected = false,
    other = false,
    up = false,
    down = false;
  for (const item of stack) {
    if (item.isDeleted) continue;
    if (ids.has(item.id)) {
      selected = true;
      down ||= other;
    } else {
      other = true;
      up ||= selected;
    }
    if (up && down) break;
  }
  return { up, down };
}

/** @param stack - Visible items ordered toward the target. @param ids - Expanded selection. @returns A stable swap past adjacent groups and bound labels. */
function advance(stack: Item[], ids: ReadonlySet<string>): Item[] {
  const parents = new Map(stack.map(item => [item.id, item]));
  const keys = stack.map(item => {
    const root = parents.get(String(item.containerId ?? "")) ?? item;
    return groups(root).at(-1) ?? root.id;
  });
  const last = new Map(keys.map((key, index) => [key, index]));
  const result: Item[] = [],
    pending: Item[] = [];
  let through = -1;
  // Delay each selected run until its neighbour's final member. Keep the relative order of both sides.
  for (const [i, item] of stack.entries()) {
    if (ids.has(item.id)) pending.push(item);
    else {
      result.push(item);
      if (pending.length && through < i) through = last.get(keys[i]!)!;
      if (i === through) {
        result.push(...pending);
        pending.length = 0;
      }
    }
  }
  return result.concat(pending);
}

/** @param stack - Stored paint order. @param ids - Expanded selection. @param action - Layer command. @returns New paint order, or the unchanged input at a boundary. */
export function reorder(stack: readonly Item[], ids: ReadonlySet<string>, action: "front" | "raise" | "lower" | "back"): readonly Item[] {
  const up = action === "front" || action === "raise";
  if (!layerRange(stack, ids)[up ? "up" : "down"]) return stack;
  const visible = stack.filter(item => !item.isDeleted);
  if (!up) visible.reverse();
  const next =
    action === "front" || action === "back"
      ? visible.filter(item => !ids.has(item.id)).concat(visible.filter(item => ids.has(item.id)))
      : advance(visible, ids);
  if (!up) next.reverse();
  // Tombstones keep their slots. Old fractional ordering hints must not override the new stack on import.
  let index = 0;
  return stack.map(original => {
    if (original.isDeleted) return original;
    const item = next[index++]!;
    if (!item.index) return item;
    const copy = { ...item };
    delete copy.index;
    return copy;
  });
}
