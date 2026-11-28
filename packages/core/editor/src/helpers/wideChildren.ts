import type { Node as PMNode } from "@quirekit/pm";

/** Child count from which a parent's child offsets are indexed for binary search. */
const wideParentChildCount = 64;

/** Start offset of every child, followed by the content size, per immutable child array. */
const offsetsByChildren = new WeakMap<readonly PMNode[], Int32Array>();

/**
 * @param children - Immutable child array of a wide parent.
 * @returns Start offset of each child inside the parent content, then the content size.
 */
function readChildOffsets(children: readonly PMNode[]): Int32Array {
  let offsets = offsetsByChildren.get(children);
  if (offsets === undefined) {
    offsets = new Int32Array(children.length + 1);
    let position = 0;
    for (let index = 0; index < children.length; index += 1) {
      offsets[index] = position;
      position += children[index]!.nodeSize;
    }
    offsets[children.length] = position;
    offsetsByChildren.set(children, offsets);
  }
  return offsets;
}

/**
 * Finds the first child that ends after, or at or after, a content offset.
 *
 * @param children - Children of the parent.
 * @param position - Offset inside the parent content.
 * @param inclusive - Whether a child ending exactly at `position` qualifies.
 * @returns Child index and its start offset; the index equals the child count when none qualifies.
 */
function findChildEndingAfter(children: readonly PMNode[], position: number, inclusive: boolean): { readonly index: number; readonly offset: number } {
  if (children.length < wideParentChildCount) {
    let offset = 0;
    for (let index = 0; index < children.length; index += 1) {
      const end = offset + children[index]!.nodeSize;
      if (inclusive ? end >= position : end > position) return { index, offset };
      offset = end;
    }
    return { index: children.length, offset };
  }
  const offsets = readChildOffsets(children);
  let low = 0;
  let high = children.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    const end = offsets[middle + 1]!;
    if (inclusive ? end >= position : end > position) high = middle;
    else low = middle + 1;
  }
  return { index: low, offset: offsets[low]! };
}

/**
 * Visits the nodes between two positions like `node.nodesBetween`.
 *
 * ProseMirror walks the children of every parent from the first one. A parent
 * with many children instead looks up the first child reaching `from` in an
 * offset index, so a range near the end of a long flat document costs the
 * same as one near its start.
 *
 * @param node - Node whose content holds the range.
 * @param from - Range start relative to the node content.
 * @param to - Range end relative to the node content.
 * @param visit - Receives each node, its position, parent and index; returning `false` skips its children.
 * @param start - Position of the node content, added to reported positions.
 */
export function visitQuireNodesBetween(
  node: PMNode,
  from: number,
  to: number,
  visit: (node: PMNode, position: number, parent: PMNode | null, index: number) => boolean | void,
  start = 0
): void {
  const children = node.content.content;
  const first = from <= 0 ? { index: 0, offset: 0 } : findChildEndingAfter(children, from, false);
  let position = first.offset;
  for (let index = first.index; index < children.length && position < to; index += 1) {
    const child = children[index]!;
    const end = position + child.nodeSize;
    if (end > from && visit(child, start + position, node, index) !== false && child.content.size > 0) {
      const inner = position + 1;
      visitQuireNodesBetween(child, Math.max(0, from - inner), Math.min(child.content.size, to - inner), visit, start + inner);
    }
    position = end;
  }
}

/**
 * Reads the text between two positions like `node.textBetween`.
 *
 * @param node - Node whose content holds the range.
 * @param from - Range start relative to the node content.
 * @param to - Range end relative to the node content.
 * @param blockSeparator - Text inserted between blocks.
 * @param leafText - Text standing in for each non-text leaf.
 * @returns Text of the range.
 */
export function readQuireTextBetween(node: PMNode, from: number, to: number, blockSeparator?: string | null, leafText?: string | null): string {
  let text = "";
  let first = true;
  visitQuireNodesBetween(node, from, to, (child, position) => {
    const childText = child.isText ? child.text!.slice(Math.max(from, position) - position, to - position)
      : !child.isLeaf ? ""
        : leafText ? leafText
          : child.type.spec.leafText ? child.type.spec.leafText(child) : "";
    if (child.isBlock && ((child.isLeaf && childText) || child.isTextblock) && blockSeparator) {
      if (first) first = false;
      else text += blockSeparator;
    }
    text += childText;
  });
  return text;
}

/**
 * Finds the node directly after a position like `node.nodeAt`.
 *
 * @param root - Node whose content holds the position.
 * @param position - Position relative to the node content.
 * @returns Node starting at the position, the text node covering it, or null.
 */
export function findQuireNodeAt(root: PMNode, position: number): PMNode | null {
  let node = root;
  let offset = position;
  for (;;) {
    const size = node.content.size;
    if (offset > size || offset < 0) throw new RangeError(`Position ${offset} outside of fragment (${node.content})`);
    const children = node.content.content;
    let index = 0;
    let childStart = 0;
    if (offset === size) {
      index = children.length;
      childStart = offset;
    } else if (offset > 0) {
      const found = findChildEndingAfter(children, offset, true);
      // A position between two children belongs to the child that starts there.
      const end = found.offset + children[found.index]!.nodeSize;
      index = end === offset ? found.index + 1 : found.index;
      childStart = end === offset ? end : found.offset;
    }
    const child = children[index];
    if (child === undefined) return null;
    if (childStart === offset || child.isText) return child;
    node = child;
    offset -= childStart + 1;
  }
}
