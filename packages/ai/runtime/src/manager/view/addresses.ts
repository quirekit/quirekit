import type { Node } from "@quirekit/pm";
import type { QuireAiBlockIdentity, QuireAiManager, QuireAiRegistry } from "../types";
import { collectQuireAiBlocks, collectQuireAiSections } from "./collect";

/** @param doc - Live document. @param registry - Editor facts. @param identity - Per-editor IDs.
 * @returns The complete index before any view window, search or story filtering.
 */
export function indexQuireAiBlocks(doc: Node, registry: QuireAiRegistry, identity: QuireAiBlockIdentity) {
  const all = collectQuireAiSections(doc, registry).flatMap(section => collectQuireAiBlocks(section, registry));
  const ids = identity.assign(all.map(block => ({ pos: block.pos, type: block.node.type.name, size: block.node.nodeSize })));
  return { all, ids };
}

/** @param manager - The same manager that serves document_read.
 * @returns Local picker search. Enumerate blocks only on demand and at most once per immutable document.
 */
export function createQuireAiBlockLookup(manager: QuireAiManager) {
  let indexed: Node | undefined;
  let rows: { id: string; label: string }[] = [];
  return (query: string) => {
    const doc = manager.editor.state.doc;
    if (indexed !== doc) {
      const { all, ids } = indexQuireAiBlocks(doc, manager.registry, manager.identity);
      rows = all.flatMap(({ node, section }, i) => {
        if (section.story || !node.isTextblock) return [];
        const label = node.textBetween(0, Math.min(node.content.size, 48)).trim().replace(/\s+/gu, " ");
        return label ? [{ id: ids[i]!, label }] : [];
      });
      indexed = doc;
    }
    const found: typeof rows = [];
    for (const row of rows) {
      if (!query || row.id === query || row.label.toLowerCase().includes(query)) found.push(row);
      if (found.length === 6) break;
    }
    return found;
  };
}
