import type { EditorListPresetItem } from "./types";

/**
 * Groups the list presets once per catalog change. Active state remains
 * separate so browsing a tab cannot change the document selection.
 * @param items - Ordered items supplied by the current editor.
 * @returns Scope groups and constant-time thumbnail lookup by preset key.
 */
export function indexListPresets(items: readonly EditorListPresetItem[]) {
  const groups = new Map<string, EditorListPresetItem[]>();
  const presets = new Map<string, EditorListPresetItem>();
  for (const item of items) {
    const group = groups.get(item.scope) ?? [];
    group.push(item);
    groups.set(item.scope, group);
    presets.set(item.value, item);
  }
  return { groups, presets };
}
