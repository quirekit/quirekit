import type { SimpleInstance, SimpleNode } from "../../vendor/types";

/**
 * In the balanced layout a main-topic branch without an explicit side takes one by its position, so inserting
 * a branch in the middle would move every later branch to the other side. Writes each branch's drawn side into
 * its data first, so an insertion moves nothing.
 * @param instance - Renderer whose main-topic branches are pinned.
 */
export function pinMindMapBranchSides(instance: SimpleInstance): void {
  if (instance.opt.layout !== "mindMap") return;
  for (const branch of instance.renderer.root.children) {
    // Floating topics keep their side with their position.
    if (branch.dir && !branch.getData("dir") && !branch.getData("_quirekitFree")) branch.nodeData.data.dir = branch.dir;
  }
}

/** @param node - Topic a sibling is added beside. @returns Data placing the new main-topic branch on that topic's side, or null. */
export function mindMapSiblingSide(node: SimpleNode): { dir: "left" | "right" } | null {
  return node.parent?.isRoot && node.dir ? { dir: node.dir } : null;
}
