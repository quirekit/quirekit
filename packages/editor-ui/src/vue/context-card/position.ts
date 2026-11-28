import type { EditorUIContextCardPlacement, EditorUIContextCardPlacementInput } from "./types";

/**
 * Places a context card under the last fragment of its target, aligned with that fragment's left edge, as a link card
 * sits under the link's last line. Without room below, it goes above the first fragment. It stays inside the boundary
 * horizontally, and is not placed at all when no fragment is visible in the boundary.
 * @param input - Target fragments, visible area and card size.
 * @returns Card position, or undefined when the target is out of view.
 */
export function placeEditorUIContextCard(input: EditorUIContextCardPlacementInput): EditorUIContextCardPlacement | undefined {
  const { rects, boundary, surface } = input, gap = input.gap ?? 6;
  const visible = rects.filter(rect => rect.x < boundary.x + boundary.width && rect.x + rect.width > boundary.x
    && rect.y < boundary.y + boundary.height && rect.y + rect.height > boundary.y);
  const first = visible[0], last = visible.at(-1);
  if (!first || !last) return undefined;
  const below = last.y + last.height + gap, above = first.y - gap - surface.height;
  const top = below + surface.height <= boundary.y + boundary.height || above < boundary.y ? below : above;
  const left = Math.min(Math.max(last.x, boundary.x), Math.max(boundary.x, boundary.x + boundary.width - surface.width));
  return { left, top };
}
