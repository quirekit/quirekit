import { Transform, type Node } from "@quirekit/pm";
import { v4 as uuidv4 } from "uuid";

/**
 * Lists repeated block identities, which concurrent copies, undos and splits
 * can produce although every peer allocates unique ones.
 *
 * @param doc - Document.
 * @returns One `duplicate:` key per repeat.
 */
export function duplicateBlockIds(doc: Node): string[] {
  const seen = new Set<string>(), problems: string[] = [];
  doc.descendants((node) => {
    const id = node.attrs.blockId;
    if (typeof id !== "string" || id.length === 0) return true;
    if (seen.has(id)) problems.push(`duplicate:block:${id}`); else seen.add(id);
    return true;
  });
  return problems;
}

/**
 * Gives every repeat of a block identity a fresh one, keeping the first.
 *
 * @param doc - Document.
 * @returns Repaired document, or null when nothing repeats.
 */
export function renewDuplicateBlockIds(doc: Node): Node | null {
  const seen = new Set<string>(), transform = new Transform(doc);
  doc.descendants((node, pos) => {
    const id = node.attrs.blockId;
    if (typeof id !== "string" || id.length === 0) return true;
    if (seen.has(id)) transform.setNodeAttribute(pos, "blockId", uuidv4()); else seen.add(id);
    return true;
  });
  return transform.docChanged ? transform.doc : null;
}
