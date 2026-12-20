import { resolveQuirePointBounds, resolveQuireRectCorners, transformQuirePoint, type QuireAffineTransform, type QuireDisplayCommand, type QuirePoint, type QuireRect } from "@quirekit/renderer";
import { mapQuireLogicalRect, mapQuirePhysicalRect } from "../../writing-mode/frame";
import { prepareQuireUprightPaintNodes, type QuireUprightPaintNode } from "../../writing-mode/paint";
import type { QuirePageTurnGroup, QuirePageTurnPage, QuirePageTurnUpright, QuirePageTurnUprightCandidate } from "./types";
import { resolveQuirePageWritingModeFrame } from "./writing-mode";
import { resolveQuirePageTurnUpright, resolveQuirePageTurnUprightMove } from "./upright";
import { findQuirePageTurnStory, mapQuirePageTurnStoryPoint, turnQuireRect } from "./turned-story";

export { turnQuirePageArrowKey } from "./turn/input";

/**
 * Separates root content painted on vertical pages from ordinary content.
 *
 * Vertical body, column and note content lies in the logical body rectangle of
 * its page; header and footer stories stay on the physical page even where, on
 * landscape paper, the logical body reaches over them.
 *
 * Content that keeps its physical orientation, such as a table in Word's vertical text, is taken out of
 * the turned body and painted in a group of its own, moved so its center lands where the turn puts it.
 *
 * @param nodes - Root content nodes in document coordinates.
 * @param pages - Snapshot pages.
 * @param upright - Returns the placement of a node that stays upright, or undefined; upright tables by default.
 * @returns Content painted untouched and content grouped per turned page.
 */
export function groupQuirePageTurnNodes<Node extends QuireUprightPaintNode & { readonly rect: QuireRect; readonly layoutOwner?: { readonly region: { readonly kind: string } } | undefined }>(
  nodes: readonly Node[],
  pages: readonly QuirePageTurnPage[] | undefined,
  upright: (node: Node) => Pick<QuirePageTurnUpright, "rect" | "box"> | undefined = (node) => resolveQuirePageTurnUpright(node as unknown as QuirePageTurnUprightCandidate)
): { readonly plain: readonly Node[]; readonly turned: readonly QuirePageTurnGroup<Node>[] } {
  const turns = (pages ?? []).flatMap((page) => {
    const frame = resolveQuirePageWritingModeFrame(page);
    return frame === undefined ? [] : [{ page, frame, nodes: [] as Node[] }];
  });
  if (turns.length === 0) return { plain: nodes, turned: [] };
  const plain: Node[] = [];
  for (const node of nodes) {
    const center = { x: node.rect.x + node.rect.width / 2, y: node.rect.y + node.rect.height / 2 };
    const band = node.layoutOwner?.region.kind === "header" || node.layoutOwner?.region.kind === "footer";
    const turn = band ? undefined : turns.find(({ frame }) => containsPoint(frame.logical, center));
    (turn?.nodes ?? plain).push(node);
  }
  return { plain, turned: turns.filter((turn) => turn.nodes.length > 0).flatMap(({ page, frame, nodes: owned }) => {
    const logicalPageRect = mapQuirePhysicalRect(frame, page.pageRect), standing: Node[] = [];
    const turnedNodes = extractUprightNodes(owned, upright, standing);
    const base = { pageIndex: page.pageIndex, pageRect: page.pageRect, logicalPageRect, frame };
    return [{ ...base, nodes: prepareQuireUprightPaintNodes(turnedNodes, "vertical-rl"),
      clip: { id: "page-turn:" + page.pageIndex, rect: logicalPageRect, transform: frame.toPhysical,
        visualBounds: page.pageRect, pageRect: page.pageRect, glyphs: { kind: "upright" as const } } },
    ...standing.map((node, index) => {
      // Painted content may overhang the visual rectangle, such as outer borders; the page clips the rest.
      const item = upright(node)!, rect = inflateRect(item.rect, 16), move = resolveQuirePageTurnUprightMove(page, item);
      return { ...base, nodes: [node], clip: { id: "page-upright:" + page.pageIndex + ":" + index, rect,
        transform: { a: 1, b: 0, c: 0, d: 1, e: move.x, f: move.y },
        visualBounds: { ...rect, x: rect.x + move.x, y: rect.y + move.y }, pageRect: page.pageRect } };
    })];
  }) };
}

/**
 * Takes the nodes that stay upright out of a content tree.
 *
 * @param nodes - Content nodes.
 * @param upright - Returns a placement for a node that stays upright.
 * @param out - Receives the upright nodes.
 * @returns The tree without them, sharing unchanged subtrees.
 */
function extractUprightNodes<Node extends QuireUprightPaintNode>(nodes: readonly Node[],
  upright: (node: Node) => object | undefined, out: Node[]): readonly Node[] {
  let changed = false;
  const kept = nodes.flatMap((node) => {
    if (upright(node) !== undefined) { out.push(node); changed = true; return []; }
    const children = node.children as readonly Node[] | undefined;
    const next = children === undefined || children.length === 0 ? children : extractUprightNodes(children, upright, out);
    if (next === children) return [node];
    changed = true;
    return [{ ...node, children: next }];
  });
  return changed ? kept : nodes;
}

/** @param rect - Rectangle. @param amount - Outset on every side. @returns The grown rectangle. */
function inflateRect(rect: QuireRect, amount: number): QuireRect {
  return { x: rect.x - amount, y: rect.y - amount, width: rect.width + amount * 2, height: rect.height + amount * 2 };
}

/**
 * Resolves how an object painted inside a vertical page's logical body reaches the physical page.
 *
 * Text-like objects turn with the line. Upright objects, such as pictures, keep their
 * orientation: turning a quarter and back about their center leaves a translation.
 *
 * @param pages - Snapshot pages.
 * @param rect - Object rectangle in document coordinates.
 * @param upright - Whether the object stays upright.
 * @returns Paint transform, or undefined when the object is not on a vertical page body.
 */
export function resolveQuirePageTurnTransform(
  pages: readonly QuirePageTurnPage[] | undefined,
  rect: QuireRect,
  upright: boolean
): QuireAffineTransform | undefined {
  const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  for (const page of pages ?? []) {
    const frame = resolveQuirePageWritingModeFrame(page);
    if (frame === undefined || !containsPoint(frame.logical, center)) continue;
    if (!upright) return frame.toPhysical;
    const turned = transformQuirePoint(center, frame.toPhysical);
    return { a: 1, b: 0, c: 0, d: 1, e: turned.x - center.x, f: turned.y - center.y };
  }
  return undefined;
}

/** @param rect - Rectangle. @param point - Point. @returns Whether the point lies inside the rectangle or on its edge. */
function containsPoint(rect: QuireRect, point: { readonly x: number; readonly y: number }): boolean {
  return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
}

/**
 * Wraps an object's paint commands in its page turn when it lies on a vertical page body.
 *
 * @param pages - Snapshot pages.
 * @param rect - Object rectangle in document coordinates; its center decides the page and the turn.
 * @param bounds - Paint bounds of the commands in document coordinates.
 * @param upright - Whether the object stays upright instead of turning with the line.
 * @param id - Stable id prefix of the wrapper.
 * @param commands - Object paint commands in document coordinates.
 * @param position - Document position of the object; one in a header or footer stays physical.
 * @returns The commands, wrapped in one transformed clip when the object is turned.
 */
export function turnQuirePageObjectCommands(
  pages: readonly QuirePageTurnPage[] | undefined,
  rect: QuireRect,
  bounds: QuireRect,
  upright: boolean,
  id: string,
  commands: readonly QuireDisplayCommand[],
  position?: number
): readonly QuireDisplayCommand[] {
  const band = position !== undefined && (pages ?? []).some((page) => page.bands?.some((range) => position >= range.from && position <= range.to));
  const transform = commands.length === 0 || band ? undefined : resolveQuirePageTurnTransform(pages, rect, upright);
  if (transform === undefined) return commands;
  const layer = commands[0]?.layer;
  return [{ id: id + ":page-turn", kind: "clip", rect: bounds, transform, commands,
    visualBounds: resolveQuirePointBounds(resolveQuireRectCorners(bounds).map((point) => transformQuirePoint(point, transform))),
    ...(layer === undefined ? {} : { layer }) }];
}

/**
 * Maps a document point on the body band of a vertical page into its logical body.
 *
 * The band spans the full page width between the body's top and bottom, so clicks in the
 * side margins reach the nearest column while the header and footer stay physical. A point on a
 * story painted a quarter turn then moves into the story's layout coordinates once the selection is in it.
 *
 * @param pages - Snapshot pages.
 * @param point - Document point.
 * @param inactive - Whether stories the selection is not in also take the point, as when entering one.
 * @returns The layout point, or the point itself where nothing turns.
 */
export function mapQuirePageTurnPoint(pages: readonly QuirePageTurnPage[] | undefined, point: QuirePoint, inactive = false): QuirePoint {
  for (const page of pages ?? []) {
    const frame = resolveQuirePageWritingModeFrame(page);
    let local: QuirePoint | undefined;
    if (frame !== undefined) {
      for (const item of page.upright ?? []) {
        const move = resolveQuirePageTurnUprightMove(page, item);
        const moved = { x: point.x - move.x, y: point.y - move.y };
        if (containsPoint(item.rect, moved)) return moved;
      }
      const band = { ...frame.physical, x: page.pageRect.x, width: page.pageRect.width };
      if (containsPoint(band, point)) local = transformQuirePoint(point, frame.toLogical);
    }
    const story = mapQuirePageTurnStoryPoint(page.stories, local ?? point, inactive);
    if (story !== undefined || local !== undefined) return story ?? local!;
  }
  return point;
}

/**
 * Maps the rectangles of an interaction answer from vertical page bodies onto the physical pages.
 *
 * Rectangles of a story painted a quarter turn are turned with the story first; the story is told by
 * the document position when the answer has one. A known position also keeps header and footer
 * answers physical where the logical body of a landscape page reaches over them.
 *
 * @param pages - Snapshot pages.
 * @param result - Answer carrying a `rect`, `ranges` of rectangles, both or neither.
 * @param position - Document position a single-rectangle answer belongs to, when known.
 * @returns The answer with logical rectangles turned into place.
 */
export function turnQuirePageAnswerRects<Result>(pages: readonly QuirePageTurnPage[] | undefined, result: Result, position?: number): Result {
  const stories = (pages ?? []).flatMap((page) => page.stories ?? []);
  if (result === null || typeof result !== "object" || (stories.length === 0 && !(pages ?? []).some((page) => page.writingMode !== undefined))) return result;
  const found = (result as { readonly position?: number | { readonly pos?: number } }).position;
  const known = position ?? (typeof found === "number" ? found : found?.pos);
  const turn = (logical: QuireRect, at: number | undefined): QuireRect => {
    const story = stories.length === 0 ? undefined : findQuirePageTurnStory(stories, logical, at);
    const rect = story === undefined ? logical : turnQuireRect(story.toPhysical, logical);
    const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    let upright: QuirePageTurnUpright | undefined;
    const band = story === undefined && at !== undefined && pages!.some((candidate) => candidate.bands?.some((range) => at >= range.from && at <= range.to));
    const page = band ? undefined : pages!.find((candidate) => candidate.writingMode !== undefined && ((upright = candidate.upright?.find((item) => containsPoint(item.rect, center)))
      !== undefined || containsPoint(resolveQuirePageWritingModeFrame(candidate)!.logical, center)));
    if (page === undefined) return rect;
    const move = upright === undefined ? undefined : resolveQuirePageTurnUprightMove(page, upright);
    return move === undefined ? mapQuireLogicalRect(resolveQuirePageWritingModeFrame(page)!, rect) : { ...rect, x: rect.x + move.x, y: rect.y + move.y };
  };
  const { rect, ranges } = result as { readonly rect?: QuireRect; readonly ranges?: readonly { readonly rect: QuireRect; readonly range?: { readonly from: number } }[] };
  return { ...result, ...(rect === undefined ? {} : { rect: turn(rect, known) }),
    ...(ranges === undefined ? {} : { ranges: ranges.map((range) => ({ ...range, rect: turn(range.rect, range.range?.from) })) }) };
}
