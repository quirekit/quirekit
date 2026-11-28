import type { ResolvedPos } from "@quirekit/pm";

/**
 * Reads a short excerpt starting at the editor's already-resolved selection. Traversing from the
 * root on every drag would visit all preceding siblings even for a few letters on the last page.
 * @param start - Lower selection endpoint, including its path through the document.
 * @param end - Exclusive preview limit in document coordinates.
 * @returns Plain text for a single-line preview.
 */
export function readStructuredSelectionExcerpt(start: ResolvedPos, end: number): string {
  let text = "";
  for (let depth = start.depth; depth >= 0; depth--) {
    const parent = start.node(depth);
    // Finish the starting parent, then continue after it in each ancestor until the excerpt is full.
    let pos = depth === start.depth ? start.pos - start.textOffset : start.after(depth + 1);
    let index = depth === start.depth ? start.index(depth) : start.indexAfter(depth);
    for (; index < parent.childCount && pos < end; index++) {
      const child = parent.child(index);
      if (child.isText) text += child.text!.slice(Math.max(0, start.pos - pos), end - pos);
      else if (child.isLeaf) text += child.type.spec.leafText?.(child) ?? "";
      else {
        const length = Math.min(child.content.size, Math.max(0, end - pos - 1));
        if (child.isBlock) text += " ";
        text += child.textBetween(0, length, " ");
      }
      pos += child.nodeSize;
    }
    if (pos >= end) break;
  }
  return text;
}
