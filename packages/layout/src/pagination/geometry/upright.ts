import { transformQuirePoint, type QuireRect } from "@quirekit/renderer";
import type { QuirePageTurnPage, QuirePageTurnStory, QuirePageTurnUpright, QuirePageTurnUprightCandidate } from "./types";
import { resolveQuirePageTurnStory } from "./turned-story";
import { resolveQuirePageWritingModeFrame } from "./writing-mode";

/** Snapshot pages with their upright content, resolved once per snapshot. */
const resolvedPages = new WeakMap<object, readonly QuirePageTurnPage[]>();

/**
 * Attaches to each vertical page the content laid out in its logical body that stays upright, and to
 * every page the stories painted a quarter turn, such as vertical text boxes.
 *
 * @param snapshot - Layout snapshot with its pages and content tree.
 * @returns Pages for page-turn queries; the snapshot's own pages when nothing on them turns.
 */
export function resolveQuirePageTurnPages<Page extends QuirePageTurnPage>(snapshot: {
  readonly pages?: readonly Page[] | undefined;
  readonly root: { readonly children?: readonly QuirePageTurnUprightCandidate[] | undefined };
  readonly state?: { readonly pm?: { readonly selection: { readonly from: number; readonly to: number } } } | undefined;
}): readonly Page[] {
  const pages = snapshot.pages ?? [];
  const cached = resolvedPages.get(snapshot);
  if (cached !== undefined) return cached as readonly Page[];
  const uprights: QuirePageTurnUpright[] = [];
  const stories: QuirePageTurnStory[] = [];
  // Turned stories are root occurrences; only vertical pages need the whole tree for upright tables.
  const deep = pages.some((page) => page.writingMode !== undefined);
  const visit = (node: QuirePageTurnUprightCandidate): void => {
    const story = resolveQuirePageTurnStory(node, snapshot.state?.pm?.selection);
    if (story !== undefined) {
      stories.push(story);
      return;
    }
    if (!deep) return;
    if (node.table !== undefined) {
      const upright = resolveQuirePageTurnUpright(node);
      if (upright !== undefined) uprights.push(upright);
      return;
    }
    node.children?.forEach(visit);
  };
  snapshot.root.children?.forEach(visit);
  if (!deep && stories.length === 0) {
    resolvedPages.set(snapshot, pages);
    return pages;
  }
  const bands = deep ? (snapshot.root.children ?? []).filter((node) => node.layoutOwner?.region.kind === "header"
    || node.layoutOwner?.region.kind === "footer").map((node) => node.range) : [];
  const resolved = pages.map((page) => {
    const frame = resolveQuirePageWritingModeFrame(page);
    const area = frame?.logical ?? page.pageRect;
    const owned = frame === undefined ? [] : uprights.filter((item) => containsQuireRectCenter(frame.logical, item.box));
    const turned = stories.filter((item) => containsQuireRectCenter(area, item.bounds));
    const held = frame === undefined ? [] : bands;
    return owned.length === 0 && turned.length === 0 && held.length === 0 ? page : { ...page, ...(owned.length === 0 ? {} : { upright: owned }),
      ...(turned.length === 0 ? {} : { stories: turned }), ...(held.length === 0 ? {} : { bands: held }) };
  });
  resolvedPages.set(snapshot, resolved);
  return resolved;
}

/**
 * Reads the upright placement of a table laid out in vertical text: it occupies its turned box at the
 * start of the line where its flow anchor stands.
 *
 * @param node - Layout node.
 * @returns Its visual rectangle and turned box, or undefined when the node is not an upright table.
 */
export function resolveQuirePageTurnUpright(node: QuirePageTurnUprightCandidate): QuirePageTurnUpright | undefined {
  const table = node.table;
  if (table?.floating?.upright !== true) return undefined;
  return { rect: table.rect, range: node.range,
    box: { x: node.rect.x, y: node.rect.y, width: table.rect.height, height: table.rect.width } };
}

/**
 * Resolves the move that paints upright content on its vertical page: its center lands on the turned
 * center of its box.
 *
 * @param page - Vertical page holding the content.
 * @param item - Upright content.
 * @returns Translation from logical coordinates onto the page.
 */
export function resolveQuirePageTurnUprightMove(page: QuirePageTurnPage, item: Pick<QuirePageTurnUpright, "rect" | "box">): { readonly x: number; readonly y: number } {
  const frame = resolveQuirePageWritingModeFrame(page)!;
  const turned = transformQuirePoint({ x: item.box.x + item.box.width / 2, y: item.box.y + item.box.height / 2 }, frame.toPhysical);
  return { x: turned.x - item.rect.x - item.rect.width / 2, y: turned.y - item.rect.y - item.rect.height / 2 };
}

/** Query snapshots whose document rectangle reaches the logical bodies, one per snapshot. */
const querySnapshots = new WeakMap<object, object>();

/**
 * Widens a snapshot's document rectangle over the logical bodies of its vertical pages and their
 * upright content, so points mapped into logical coordinates are inside the document for hit tests.
 *
 * @param snapshot - Layout snapshot.
 * @returns The snapshot itself when no page is vertical, otherwise a widened view of it.
 */
export function resolveQuirePageTurnQuerySnapshot<Snapshot extends {
  readonly documentRect: QuireRect;
  readonly pages?: readonly QuirePageTurnPage[] | undefined;
  readonly root: { readonly children?: readonly QuirePageTurnUprightCandidate[] | undefined };
}>(snapshot: Snapshot): Snapshot {
  const pages = resolveQuirePageTurnPages(snapshot);
  if (pages === snapshot.pages || pages.length === 0) return snapshot;
  const cached = querySnapshots.get(snapshot);
  if (cached !== undefined) return cached as Snapshot;
  let rect = snapshot.documentRect;
  for (const page of pages) {
    const frame = resolveQuirePageWritingModeFrame(page);
    if (frame === undefined) continue;
    for (const item of [frame.logical, ...(page.upright ?? []).map((upright) => upright.rect)]) rect = unionRect(rect, item);
  }
  const widened = { ...snapshot, documentRect: rect };
  querySnapshots.set(snapshot, widened);
  return widened;
}

/** @param a - Rectangle. @param b - Rectangle. @returns Smallest rectangle containing both. */
function unionRect(a: QuireRect, b: QuireRect): QuireRect {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
}

/**
 * Resolves the rectangle a page covers for coarse interaction queries. A vertical page lays its body out
 * in logical coordinates reaching past the paper's width, so its band spans the page height without a
 * horizontal bound.
 *
 * @param page - Snapshot page.
 * @returns Query rectangle in document coordinates.
 */
export function resolveQuirePageQueryRect(page: Pick<QuirePageTurnPage, "pageRect" | "writingMode">): QuireRect {
  return page.writingMode === undefined ? page.pageRect : { ...page.pageRect, x: page.pageRect.x - 1e5, width: page.pageRect.width + 2e5 };
}

/**
 * Resolves the rectangle a layout box occupies for visibility culling. Upright content is culled by the
 * box it takes in the body, since its logical rectangle sits outside the page.
 *
 * @param node - Layout box or node.
 * @returns Culling rectangle in document coordinates.
 */
export function resolveQuireLayoutCullRect(node: QuirePageTurnUprightCandidate & { readonly paintBounds?: QuireRect | undefined }): QuireRect {
  return node.paintBounds ?? resolveQuireLayoutVisualRect(node);
}

/**
 * Resolves the rectangle a layout node's visuals occupy before paint bounds: the box an upright table
 * takes in the body, a table's own rectangle, or the node rectangle.
 *
 * @param node - Layout box or node.
 * @returns Visual rectangle in document coordinates.
 */
export function resolveQuireLayoutVisualRect(node: QuirePageTurnUprightCandidate): QuireRect {
  return resolveQuirePageTurnUpright(node)?.box ?? node.table?.rect ?? node.rect;
}

/**
 * Tests whether a rectangle's center lies inside a container, edges included.
 *
 * @param container - Containing rectangle.
 * @param rect - Tested rectangle.
 * @returns Whether the center is inside.
 */
export function containsQuireRectCenter(container: QuireRect, rect: QuireRect): boolean {
  const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
  return x >= container.x && x <= container.x + container.width && y >= container.y && y <= container.y + container.height;
}

/**
 * Finds the upright content holding a rectangle, so navigation inside it stays among its own lines.
 *
 * @param snapshot - Layout snapshot.
 * @param rect - Logical rectangle, such as a caret.
 * @returns Logical rectangle of the upright content, or undefined outside every upright item.
 */
export function findQuirePageTurnUprightRect(snapshot: Parameters<typeof resolveQuirePageTurnPages>[0], rect: QuireRect): QuireRect | undefined {
  for (const page of resolveQuirePageTurnPages(snapshot)) {
    const item = page.upright?.find((upright) => containsQuireRectCenter(upright.rect, rect));
    if (item !== undefined) return item.rect;
  }
  return undefined;
}

/**
 * Finds the move painting upright content whose logical rectangle holds a rectangle's center.
 *
 * @param pages - Snapshot pages with their upright content.
 * @param rect - Logical rectangle, such as a table fragment.
 * @returns Translation onto the page, or undefined outside every upright item.
 */
export function findQuirePageTurnUprightMove(pages: readonly QuirePageTurnPage[], rect: QuireRect | undefined): { readonly x: number; readonly y: number } | undefined {
  if (rect === undefined) return undefined;
  for (const page of pages) {
    const item = page.upright?.find((upright) => containsQuireRectCenter(upright.rect, rect));
    if (item !== undefined) return resolveQuirePageTurnUprightMove(page, item);
  }
  return undefined;
}
