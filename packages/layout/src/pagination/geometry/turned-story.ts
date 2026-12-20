import { resolveQuirePointBounds, resolveQuireRectCorners, transformQuirePoint, type QuireAffineTransform, type QuirePoint, type QuireRect } from "@quirekit/renderer";
import type { QuirePageTurnStory } from "./types";

/**
 * Reads a story laid out horizontally and painted a quarter turn, such as the text of a vertical text box.
 *
 * Only quarter turns map rectangles onto rectangles; stories under other turns keep their layout geometry.
 *
 * @param node - Layout node with its paint transform.
 * @param selection - Current selection, which makes the story active when inside it.
 * @returns The turned story, or undefined for other nodes.
 */
export function resolveQuirePageTurnStory(node: {
  readonly rect: QuireRect;
  readonly range: { readonly from: number; readonly to: number };
  readonly paintTransform?: QuireAffineTransform | undefined;
}, selection?: { readonly from: number; readonly to: number }): QuirePageTurnStory | undefined {
  const t = node.paintTransform;
  const det = t === undefined ? 0 : t.a * t.d - t.b * t.c;
  if (t === undefined || Math.abs(t.a) > 1e-9 || Math.abs(t.d) > 1e-9 || det === 0) return undefined;
  const toLogical = { a: t.d / det, b: -t.b / det, c: -t.c / det, d: t.a / det,
    e: (t.c * t.f - t.d * t.e) / det, f: (t.b * t.e - t.a * t.f) / det };
  const active = selection !== undefined && selection.from >= node.range.from && selection.to <= node.range.to;
  return { rect: node.rect, range: node.range, toPhysical: t, toLogical, bounds: turnQuireRect(t, node.rect), active };
}

/**
 * Maps a point inside a turned story into the story's layout coordinates.
 *
 * @param stories - Turned stories of one page.
 * @param point - Point in the page's layout coordinates.
 * @param inactive - Whether stories the selection is not in also take the point.
 * @returns The story point, or undefined outside every story.
 */
export function mapQuirePageTurnStoryPoint(stories: readonly QuirePageTurnStory[] | undefined, point: QuirePoint, inactive = false): QuirePoint | undefined {
  const story = stories?.find((item) => (inactive || item.active === true) && point.x >= item.bounds.x && point.x <= item.bounds.x + item.bounds.width
    && point.y >= item.bounds.y && point.y <= item.bounds.y + item.bounds.height);
  return story === undefined ? undefined : transformQuirePoint(point, story.toLogical);
}

/**
 * Finds the turned story owning an answer rectangle: by document position when known, else by its center.
 *
 * @param stories - Turned stories of all pages.
 * @param rect - Answer rectangle in layout coordinates.
 * @param position - Document position the rectangle belongs to, when known.
 * @returns The owning story, or undefined.
 */
export function findQuirePageTurnStory(stories: readonly QuirePageTurnStory[], rect: QuireRect, position: number | undefined): QuirePageTurnStory | undefined {
  const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
  return stories.find((item) => position === undefined
    ? x >= item.rect.x && x <= item.rect.x + item.rect.width && y >= item.rect.y && y <= item.rect.y + item.rect.height
    : position >= item.range.from && position <= item.range.to);
}

/**
 * Maps a physical arrow key inside a turned story to the key moving the same way in its layout.
 *
 * @param stories - Turned stories.
 * @param position - Document position of the moving selection head.
 * @param key - Physical key name.
 * @returns Layout key name, or undefined outside every story.
 */
export function turnQuirePageStoryArrowKey(stories: readonly QuirePageTurnStory[], position: number, key: string): string | undefined {
  const story = stories.find((item) => position >= item.range.from && position <= item.range.to);
  const vector = arrowVectors[key];
  if (story === undefined || vector === undefined) return undefined;
  const t = story.toLogical, x = t.a * vector[0] + t.c * vector[1], y = t.b * vector[0] + t.d * vector[1];
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? "ArrowRight" : "ArrowLeft") : (y > 0 ? "ArrowDown" : "ArrowUp");
}

/** Physical direction of each arrow key. */
const arrowVectors: Readonly<Record<string, readonly [number, number]>> = {
  ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1]
};

/**
 * @param transform - Quarter turn.
 * @param rect - Rectangle.
 * @returns Bounds of the turned rectangle.
 */
export function turnQuireRect(transform: QuireAffineTransform, rect: QuireRect): QuireRect {
  return resolveQuirePointBounds(resolveQuireRectCorners(rect).map((point) => transformQuirePoint(point, transform)));
}
