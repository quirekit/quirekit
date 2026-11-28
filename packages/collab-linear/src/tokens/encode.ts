import type { Fragment, Node } from "@quirekit/pm-model";
import type { Token } from "../types";
import { encodeNodeAttrs } from "./attrs";

const CLOSE: Token = { k: "x" };

/**
 * Encodes the tokens of document positions `[from, to)`.
 *
 * @param doc - Document.
 * @param from - First position.
 * @param to - End position.
 * @returns Tokens, one per position.
 */
export function encodeRange(doc: Node, from = 0, to = doc.content.size): Token[] {
  const out: Token[] = [];
  if (to > from) encodeFragment(doc.content, 0, from, to, out);
  return out;
}

/**
 * Appends the tokens of one fragment that overlap `[from, to)`. Children
 * outside the window are skipped, so the cost follows the window size.
 *
 * @param fragment - Fragment.
 * @param start - Position of the fragment's first child.
 * @param from - Window start.
 * @param to - Window end.
 * @param out - Token sink.
 */
function encodeFragment(fragment: Fragment, start: number, from: number, to: number, out: Token[]): void {
  let pos = start;
  for (let index = 0; index < fragment.childCount && pos < to; index++) {
    const child = fragment.child(index);
    const end = pos + child.nodeSize;
    if (end > from) encodeNode(child, pos, from, to, out);
    pos = end;
  }
}

/**
 * Appends the tokens of one node that overlap `[from, to)`.
 *
 * @param node - Node.
 * @param pos - Position before the node.
 * @param from - Window start.
 * @param to - Window end.
 * @param out - Token sink.
 */
function encodeNode(node: Node, pos: number, from: number, to: number, out: Token[]): void {
  if (node.isText) {
    const attrs = encodeNodeAttrs({}, node.marks);
    const text = node.text!;
    const first = Math.max(from - pos, 0);
    const last = Math.min(to - pos, text.length);
    for (let i = first; i < last; i++) out.push({ k: "c", c: text[i]!, a: attrs });
    return;
  }
  const attrs = encodeNodeAttrs(node.attrs, node.marks);
  if (node.isLeaf) { out.push({ k: "l", t: node.type.name, a: attrs, i: node.isInline }); return; }
  if (pos >= from) out.push({ k: "o", t: node.type.name, a: attrs });
  encodeFragment(node.content, pos + 1, from, to, out);
  if (pos + node.nodeSize - 1 < to) out.push(CLOSE);
}
