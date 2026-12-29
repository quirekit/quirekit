import type { SimpleInstance, SimpleTree } from "../../vendor/types";
import { settleMindMapLayout } from "../layout";
import { setMindMapSelection } from "../../vendor/selection";
import type { MindMapViewInsets } from "./types";

const currentFilter = "drop-shadow(0 0 1px var(--qk-mind-accent,#4855ec)) drop-shadow(0 0 5px var(--qk-mind-accent,#4855ec))";
const matchFilter = "drop-shadow(0 0 4px color-mix(in srgb,var(--qk-mind-accent,#4855ec) 45%,transparent))";

/**
 * Moves the view the least distance that shows a topic inside the uncovered part of the canvas.
 * @param instance - Live geometry. @param node - Drawn topic. @param insets - Covered edges.
 */
function revealInside(instance: SimpleInstance, node: { left: number; top: number; width: number; height: number }, insets: MindMapViewInsets): void {
  const { scale, x, y } = instance.view, margin = 24;
  const area = { left: (insets.left ?? 0) + margin, top: (insets.top ?? 0) + margin,
    right: instance.width - (insets.right ?? 0) - margin, bottom: instance.height - (insets.bottom ?? 0) - margin };
  const left = node.left * scale + x, top = node.top * scale + y, width = node.width * scale, height = node.height * scale;
  // A topic larger than the uncovered area aligns its leading edge.
  const dx = left < area.left || width > area.right - area.left ? area.left - left : Math.min(0, area.right - left - width);
  const dy = top < area.top || height > area.bottom - area.top ? area.top - top : Math.min(0, area.bottom - top - height);
  if (dx || dy) instance.view.translateXY(dx, dy);
}

/** @param tree - Render carrier. @param id - Wanted topic. @returns Carriers from the root down to the topic, or an empty path. */
function pathTo(tree: SimpleTree, id: string): SimpleTree[] {
  if (tree.data.uid === id) return [tree];
  for (const child of tree.children) { const path = pathTo(child, id); if (path.length) return [tree, ...path]; }
  return [];
}

/** @param tree - Render carrier. @param ids - Topics to find. @param visit - Receives each found carrier. */
function each(tree: SimpleTree, ids: ReadonlySet<string>, visit: (tree: SimpleTree) => void): void {
  if (ids.has(tree.data.uid)) visit(tree);
  tree.children.forEach(child => each(child, ids, visit));
}

/**
 * Shows search matches on the canvas without changing the document or its history. Branches opened
 * to show a match stay open only in the view: every copy of the render tree, which feeds both the
 * undo history and every captured document, reports them folded, and clearing folds them again.
 * @param instance - Owned renderer.
 * @returns Match presentation operations and teardown.
 */
export function createMindMapSearchView(instance: SimpleInstance) {
  const opened = new Set<string>();
  let matches: ReadonlySet<string> = new Set(), current: string | null = null;
  const copy = instance.command.getCopyData.bind(instance.command);
  instance.command.getCopyData = () => {
    const data = copy();
    if (data && opened.size) each(data, opened, tree => { tree.data.expand = false; });
    return data;
  };
  /** Applies highlights to the topics drawn by the latest layout. */
  function paint(): void {
    for (const node of Object.values(instance.renderer.nodeCache)) {
      const element = node.group?.node, id = String(node.getData("uid"));
      if (!element) continue;
      element.style.filter = id === current ? currentFilter : matches.has(id) ? matchFilter : "";
    }
  }
  instance.on("node_tree_render_end", paint);
  /** @returns Completion of folding every branch this view opened. */
  async function fold(): Promise<void> {
    if (!opened.size) return;
    each(instance.renderer.renderTree, opened, tree => { tree.data.expand = false; });
    opened.clear();
    await settleMindMapLayout(instance);
  }
  return {
    /**
     * @param ids - Topics holding matches. @param id - Topic of the current match, or null.
     * @param reveal - Whether to open folded branches above the current topic, select it and move it into view.
     * @param insets - Canvas edges covered by host chrome, such as the find bar.
     * @returns Whether the current topic is drawn.
     */
    async show(ids: readonly string[], id: string | null, reveal = true, insets: MindMapViewInsets = {}): Promise<boolean> {
      matches = new Set(ids); current = id;
      if (id === null || !reveal) { paint(); return id !== null && !!instance.renderer.findNodeByUid(id); }
      const path = pathTo(instance.renderer.renderTree, id);
      let changed = false;
      for (const tree of path.slice(0, -1)) if (tree.data.expand === false) { tree.data.expand = true; opened.add(tree.data.uid); changed = true; }
      if (changed) await settleMindMapLayout(instance);
      paint();
      const node = instance.renderer.findNodeByUid(id);
      if (!node) return false;
      setMindMapSelection(instance, [node]); revealInside(instance, node, insets);
      return true;
    },
    /** @returns Completion of removing highlights and folding branches opened for matches. */
    async clear(): Promise<void> {
      matches = new Set(); current = null; paint();
      await fold();
    },
    /**
     * Runs work that reads the drawn canvas as artwork, such as a snapshot, without search state.
     * @param work - Canvas reader. @returns Its result, with highlights and opened branches restored afterwards.
     */
    async without<T>(work: () => Promise<T> | T): Promise<T> {
      if (!opened.size && !matches.size && current === null) return work();
      const kept = { matches, current, opened: [...opened] };
      matches = new Set(); current = null; paint(); await fold();
      try { return await work(); }
      finally {
        matches = kept.matches; current = kept.current;
        each(instance.renderer.renderTree, new Set(kept.opened), tree => { tree.data.expand = true; opened.add(tree.data.uid); });
        await settleMindMapLayout(instance); paint();
      }
    },
    /** Detaches painting; the instance is being destroyed. */
    dispose(): void { instance.off("node_tree_render_end", paint); },
  };
}
