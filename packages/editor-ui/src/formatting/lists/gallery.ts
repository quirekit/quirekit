import type { EditorListPresetItem, EditorListPreviewLine } from "./types";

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

/**
 * Reserve the longest marker's width before projecting the text strokes in
 * the shared 120 × 90 preview. No document measurement or font loading is needed.
 * @param lines - Canonical list markers in display order.
 * @returns Drawing instructions in SVG viewBox coordinates.
 */
export function projectListPreview(lines: readonly EditorListPreviewLine[]) {
  const textStart = Math.max(32, ...lines.map(line => line.marker.length * 7 + 6));
  return lines.map(({marker,depth},index) => ({
    marker, transform: `translate(${12 + depth * 8}, ${22 + index * 22})`,
    path: `M ${textStart} 0 H ${92 - depth * 8}`
  }));
}
