import type { Element, Node } from "@xmldom/xmldom";
import { parseWorkbookRange } from "@quirekit/workbook";
import { child, children } from "../opc/xml";

/** @param data - Worksheet sheetData. @returns Row elements by worksheet position. */
export function indexRows(data: Element): Map<number, Element> {
  let next = 0;
  return new Map(children(data, "row").map(node => {
    const row = node.hasAttribute("r") ? Number(node.getAttribute("r")) - 1 : next;
    next = row + 1;
    return [row, node];
  }));
}

/** @param row - Worksheet row. @returns Cell elements by absolute column. */
export function indexCells(row: Element): Map<number, Element> {
  let next = 0;
  return new Map(children(row, "c").map(node => {
    const ref = node.getAttribute("r");
    const column = ref ? parseWorkbookRange("", ref).startColumn : next;
    next = column + 1;
    return [column, node];
  }));
}

/** @param parent - Element owning sorted data children. @param nodes - Elements keyed by position. */
export function appendOrdered(parent: Element, nodes: ReadonlyMap<number, Element>): void {
  const ordered = [...nodes].sort(([left], [right]) => left - right);
  const elements = new Set<Node>(nodes.values());
  const extension = child(parent, "extLst");
  let next: Node | null = extension ?? null;
  // The ordered elements occupy the suffix before extLst, after the other source children.
  for (let sibling = extension ? extension.previousSibling : parent.lastChild;
    sibling && (elements.has(sibling) || isIndentation(sibling)); sibling = sibling.previousSibling) {
    next = sibling;
  }
  // Reattaching a node rebuilds the XML child list. Keep correctly placed nodes attached and append new trailing nodes in order.
  for (const [, node] of ordered) {
    while (next && isIndentation(next)) next = next.nextSibling;
    if (node !== next) parent.insertBefore(node, next);
    next = node.nextSibling;
  }
}

/** @param node - Worksheet child. @returns Whether it contains only XML indentation. */
function isIndentation(node: Node): boolean {
  return node.nodeType === 3 && /^[\t\n\r ]*$/u.test(node.nodeValue ?? "");
}
