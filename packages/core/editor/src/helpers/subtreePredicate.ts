import type { Node as PMNode } from "@quirekit/pm";

/** Child count from which a parent tracks its matching children as an index list. */
const wideParentChildCount = 64;

/** Recent wide parents each predicate keeps as comparison bases. */
const wideParentBaseCount = 4;

/** Per predicate, reads the indices of a wide parent's children whose subtree holds a match. */
const matchingChildReaders = new WeakMap<(node: PMNode) => boolean, (parent: PMNode) => readonly number[]>();

/**
 * Creates a memoized test for whether a node or any of its descendants matches.
 *
 * ProseMirror nodes are immutable and shared between document versions, so
 * after an edit only nodes on the changed path are evaluated again. `matches`
 * must depend on the node alone (type, attributes, marks, text), never on its
 * position or document.
 *
 * A parent with many children is on that changed path whenever one child is
 * edited. Its children are compared by identity with those of a recent parent,
 * and the result of every unchanged child is taken from that parent, so the
 * cost is one comparison per child instead of one memo lookup per child.
 *
 * @param matches - Pure predicate over one node.
 * @returns Test whether the node's subtree contains a match.
 */
export function createQuireSubtreePredicate(
  matches: (node: PMNode) => boolean
): (node: PMNode) => boolean {
  const memo = new WeakMap<PMNode, boolean>();
  const matchingChildren = new WeakMap<PMNode, readonly number[]>();
  const recentWideParents: WeakRef<PMNode>[] = [];

  const contains = (node: PMNode): boolean => {
    if (node.isText) return matches(node);
    const known = memo.get(node);
    if (known !== undefined) return known;
    let result = matches(node);
    if (node.childCount >= wideParentChildCount) {
      result = readMatchingChildren(node).length > 0 || result;
    } else {
      for (let index = 0; !result && index < node.childCount; index += 1) {
        result = contains(node.child(index));
      }
    }
    memo.set(node, result);
    return result;
  };

  /**
   * @param parent - Parent with at least {@link wideParentChildCount} children.
   * @returns Ascending indices of its children whose subtree holds a match.
   */
  const readMatchingChildren = (parent: PMNode): readonly number[] => {
    const known = matchingChildren.get(parent);
    if (known !== undefined) return known;
    const children = parent.content.content;
    const indexes: number[] = [];
    let prefix = 0;
    let suffix = 0;
    const base = findWideParentBase(parent);
    if (base !== undefined) {
      // An edit replaces a run of children; the shared leading and trailing
      // children keep the result they had under the base parent.
      const previous = base.parent.content.content;
      const limit = Math.min(children.length, previous.length);
      while (prefix < limit && children[prefix] === previous[prefix]) prefix += 1;
      while (suffix < limit - prefix && children[children.length - 1 - suffix] === previous[previous.length - 1 - suffix]) suffix += 1;
      for (const index of base.indexes) {
        if (index >= prefix) break;
        indexes.push(index);
      }
    }
    for (let index = prefix; index < children.length - suffix; index += 1) {
      if (contains(children[index]!)) indexes.push(index);
    }
    if (base !== undefined && suffix > 0) {
      const previousLength = base.parent.childCount;
      const shift = children.length - previousLength;
      for (const index of base.indexes) {
        if (index >= previousLength - suffix) indexes.push(index + shift);
      }
    }
    matchingChildren.set(parent, indexes);
    recentWideParents.unshift(new WeakRef(parent));
    if (recentWideParents.length > wideParentBaseCount) recentWideParents.pop();
    return indexes;
  };

  /**
   * @param parent - New wide parent.
   * @returns A recent wide parent that shares its first or last child, with that parent's matching children.
   */
  const findWideParentBase = (parent: PMNode): { readonly parent: PMNode; readonly indexes: readonly number[] } | undefined => {
    for (const reference of recentWideParents) {
      const candidate = reference.deref();
      if (candidate === undefined || (candidate.firstChild !== parent.firstChild && candidate.lastChild !== parent.lastChild)) continue;
      const indexes = matchingChildren.get(candidate);
      if (indexes !== undefined) return { parent: candidate, indexes };
    }
    return undefined;
  };

  matchingChildReaders.set(contains, readMatchingChildren);
  return contains;
}

/**
 * Visits descendants like `node.descendants`, skipping subtrees with no match.
 *
 * Positions, parents, indices and returning `false` to skip a node's children
 * follow `descendants`; only nodes whose subtree contains a match are visited.
 *
 * @param node - Root whose descendants are visited.
 * @param contains - Subtree test from {@link createQuireSubtreePredicate}.
 * @param visit - Receives each visited node, its position, parent and index.
 */
export function visitQuireMatchingDescendants(
  node: PMNode,
  contains: (node: PMNode) => boolean,
  visit: (node: PMNode, position: number, parent: PMNode | null, index: number) => boolean | void
): void {
  const readMatchingChildren = matchingChildReaders.get(contains);
  const walk = (parent: PMNode, start: number): void => {
    if (readMatchingChildren === undefined || parent.childCount < wideParentChildCount) {
      parent.forEach((child, offset, index) => {
        if (!contains(child)) return;
        const position = start + offset;
        if (visit(child, position, parent, index) !== false && child.childCount > 0) walk(child, position + 1);
      });
      return;
    }
    // A wide parent already knows which children to enter; the others only
    // contribute their size to the positions of the ones after them.
    const indexes = readMatchingChildren(parent);
    const children = parent.content.content;
    let offset = 0;
    let next = 0;
    for (let index = 0; next < indexes.length; index += 1) {
      const child = children[index]!;
      if (indexes[next] === index) {
        next += 1;
        const position = start + offset;
        if (visit(child, position, parent, index) !== false && child.childCount > 0) walk(child, position + 1);
      }
      offset += child.nodeSize;
    }
  };
  walk(node, 0);
}
