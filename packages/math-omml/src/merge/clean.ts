import { childrenOf, tagOf } from "../decode/nodes";
import { isMark } from "../tokens/classify";
import type { OmmlElement, OmmlNode } from "../types";

/** Revision wrappers around inserted text; a copy keeps the text without the record. */
const insertions = new Set(["w:ins", "w:moveTo"]);

/**
 * Copies nodes without bookmarks, deleted text and revision records, which must stay unique in a document.
 * @param nodes - Original nodes.
 * @returns Copy; unchanged nodes are shared.
 */
export function cleanCopy(nodes: readonly OmmlNode[]): readonly OmmlNode[] {
  return nodes.flatMap((node): readonly OmmlNode[] => {
    const tag = tagOf(node);
    if (tag === undefined) return [node];
    if (isMark(tag) || tag === "w:rPrChange") return [];
    const children = childrenOf(node), cleaned = cleanCopy(children);
    if (insertions.has(tag)) return cleaned;
    return [cleaned.length === children.length && cleaned.every((item, index) => item === children[index]) ? node : { ...node, [tag]: cleaned } as OmmlElement];
  });
}
