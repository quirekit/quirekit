import { Fragment, Slice, type Mark, type Node as PMNode } from "@quirekit/pm";

/**
 * @param content - Content at any depth.
 * @param change - Gives the node to put for a node, whose own content is changed afterwards; null leaves it out.
 * @returns The changed content; unchanged parts stay the same objects.
 */
export function mapNodes(content: Fragment, change: (node: PMNode) => PMNode | null): Fragment {
  const nodes: PMNode[] = [];
  let changed = false;
  content.forEach(node => {
    const own = change(node);
    const next = own === null || own.isLeaf ? own : withContent(own, mapNodes(own.content, change));
    changed ||= next !== node;
    if (next !== null) nodes.push(next);
  });
  return changed ? Fragment.fromArray(nodes) : content;
}

/** @param node - Node. @param content - Its new content. @returns The node with it. */
function withContent(node: PMNode, content: Fragment): PMNode {
  return content === node.content ? node : node.copy(content);
}

/** @param node - Node. @param attrs - Its new attributes. @returns The node with them. */
export function withAttrs(node: PMNode, attrs: PMNode["attrs"]): PMNode {
  return attrs === node.attrs ? node : node.type.create(attrs, node.content, node.marks);
}

/**
 * @param node - Node.
 * @param change - Gives the new attributes of a mark, or null to take it away.
 * @returns The node with its marks changed.
 */
export function withMarkAttrs(node: PMNode, change: (mark: Mark) => Mark["attrs"] | null): PMNode {
  if (node.marks.length === 0) return node;
  const marks = node.marks.flatMap(mark => {
    const attrs = change(mark);
    return attrs === null ? [] : [attrs === mark.attrs ? mark : mark.type.create(attrs)];
  });
  return marks.length === node.marks.length && marks.every((mark, index) => mark === node.marks[index]) ? node : node.mark(marks);
}

/** @param slice - Slice. @param change - See {@link mapNodes}. @returns The slice with its nodes changed. */
export function mapSlice(slice: Slice, change: (node: PMNode) => PMNode | null): Slice {
  const content = mapNodes(slice.content, change);
  return content === slice.content ? slice : new Slice(content, slice.openStart, slice.openEnd);
}
