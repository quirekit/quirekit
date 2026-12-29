import { Fragment, Slice, type Node as PMNode } from "@quirekit/pm";

/**
 * Closes the open ends of content from outside at the outermost node whose edges an edit may not cross, such as a
 * table, so a paste puts the node in whole instead of joining its first and last text with the text around it.
 *
 * @param slice - Content as a parser or a document cut left it, open as far as it goes.
 * @param stops - Tells the nodes to close at; those whose edges an edit may not cross by default.
 * @returns The slice, open only outside such nodes.
 */
export function closeQuireIsolatingEnds(slice: Slice, stops: (node: PMNode) => boolean = isIsolating): Slice {
  return closeEnds(slice, stopDepth(slice, 1, 0, stops), stopDepth(slice, -1, 0, stops));
}

/**
 * Closes the open ends of a copied selection as {@link closeQuireIsolatingEnds} does, except at the nodes the whole
 * selection was in: text copied inside one table cell stays text.
 *
 * @param slice - Copied selection, with the nodes around it as open wrappers.
 * @returns The slice, open only where the copy did not reach across such a node's edge.
 */
export function closeQuireCopiedIsolatingEnds(slice: Slice): Slice {
  let shared = 0;
  const around: PMNode[] = [];
  for (let content = slice.content; shared < Math.min(slice.openStart, slice.openEnd) && content.childCount === 1; shared += 1) {
    around.push(content.firstChild!);
    content = content.firstChild!.content;
  }
  // Between cells there is no place for text of its own: a copy that spans several of them is of the table.
  while (shared > 0 && !holdsText(around[shared - 1]!)) shared -= 1;
  return closeEnds(slice, stopDepth(slice, 1, shared, isIsolating), stopDepth(slice, -1, shared, isIsolating));
}

/** @returns Whether an edit may not cross the node's edges. */
function isIsolating(node: PMNode): boolean {
  return node.type.spec.isolating === true;
}

/** @returns Whether a paragraph or text can stand directly in the node. */
function holdsText(node: PMNode): boolean {
  if (node.inlineContent) return true;
  const { contentMatch } = node.type;
  for (let index = 0; index < contentMatch.edgeCount; index += 1) if (contentMatch.edge(index).type.isTextblock) return true;
  return false;
}

/**
 * @param slice - A slice.
 * @param side - 1 for its start, -1 for its end.
 * @param from - Depth to start at.
 * @param stops - Tells the nodes to close at.
 * @returns How many levels of that side are open outside the first such node.
 */
function stopDepth(slice: Slice, side: 1 | -1, from: number, stops: (node: PMNode) => boolean): number {
  const open = side > 0 ? slice.openStart : slice.openEnd;
  let content = slice.content;
  for (let depth = 0; depth < open; depth += 1) {
    const node = side > 0 ? content.firstChild : content.lastChild;
    if (node === null || depth >= from && stops(node)) return depth;
    content = node.content;
  }
  return open;
}

/** @returns The slice open to these depths, with what the closed nodes require filled in. */
function closeEnds(slice: Slice, openStart: number, openEnd: number): Slice {
  if (openStart >= slice.openStart && openEnd >= slice.openEnd) return slice;
  let content = slice.content;
  if (openStart < slice.openStart) content = fillSide(content, 1, openStart, slice.openStart, 0);
  if (openEnd < slice.openEnd) content = fillSide(content, -1, openEnd, slice.openEnd, 0);
  return new Slice(content, openStart, openEnd);
}

/**
 * Fills in what the nodes along one side require once closed.
 *
 * @param content - Content at a depth.
 * @param side - 1 for the start, -1 for the end.
 * @param from - First depth that is closed.
 * @param to - Depth the side was open to.
 * @param depth - Depth of the content.
 * @returns The content with the nodes from `from` on complete.
 */
function fillSide(content: Fragment, side: 1 | -1, from: number, to: number, depth: number): Fragment {
  const index = side > 0 ? 0 : content.childCount - 1, node = content.child(index);
  let inner = depth < to - 1 ? fillSide(node.content, side, from, to, depth + 1) : node.content;
  if (depth >= from) {
    inner = side > 0
      ? (node.type.contentMatch.fillBefore(inner) ?? Fragment.empty).append(inner)
      : inner.append(node.type.contentMatch.matchFragment(inner)?.fillBefore(Fragment.empty, true) ?? Fragment.empty);
  }
  return content.replaceChild(index, node.copy(inner));
}
