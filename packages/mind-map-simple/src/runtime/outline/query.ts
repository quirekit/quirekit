import type { SimpleTree } from "../../vendor/types";
import type { MindMapOutlineEntry } from "./types";

/**
 * Reads the retained tree only when an outline consumer requests a new accepted version. In the balanced
 * layout the main topic's branches are listed right side first, then left side, as the canvas shows them,
 * so neighbours in the outline are the siblings that indenting and reordering act on.
 * @param tree - Validated private history carrier, including hidden descendants.
 * @param renderedSide - Side a rendered branch actually grows on, which the renderer decides.
 * @returns Frozen preorder index with no vendor references or geometry.
 */
export function readSimpleOutline(tree: SimpleTree, renderedSide: (id: string) => "left" | "right" | undefined = () => undefined): readonly MindMapOutlineEntry[] {
  const entries: MindMapOutlineEntry[] = [];
  const balanced = tree.data._quirekitLayout === "mind-map";
  /** @param node - Retained topic. @param parentId - Canonical parent. @param depth - Local depth.
   * @param hidden - Whether an ancestor is folded. @param free - Independent-tree ownership. */
  function visit(node: SimpleTree, parentId: string | null, depth: number, hidden: boolean, free: boolean, side?: "left" | "right"): void {
    const { data } = node;
    entries.push(Object.freeze({ id: data.uid, text: data.text, parentId, depth, hidden, free, collapsed: !data.expand, ...(side ? { side } : {}),
      ...(typeof data._quirekitKind === "string" ? { kind: data._quirekitKind } : {}) }));
    if (node === tree && balanced) {
      const branches = node.children.filter(child => !child.data._quirekitFree)
        .map(child => ({ child, side: renderedSide(child.data.uid) ?? (child.data.dir as "left" | "right" | undefined) ?? "right" }));
      for (const want of ["right", "left"] as const) for (const branch of branches) if (branch.side === want) visit(branch.child, data.uid, 1, hidden || !data.expand, false, want);
      for (const child of node.children) if (child.data._quirekitFree) visit(child, null, 0, false, true);
      return;
    }
    for (const child of node.children) {
      const independent = !!child.data._quirekitFree;
      visit(child, independent ? null : data.uid, independent ? 0 : depth + 1,
        independent ? false : hidden || !data.expand, free || independent);
    }
  }
  visit(tree, null, 0, false, false);
  return Object.freeze(entries);
}
