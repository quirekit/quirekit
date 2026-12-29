import type { OFDSourcePage } from "../types";
import { createArchiveTargetIndex } from "../archive-check/targets";
import type { ArchiveGotoStatus } from "../archive-check/types";
import { ofdNamespace } from "../xml/parse";
import type { SourceElement } from "../xml/types";

/** Resolves an archive action's Goto against its owning document. */
export type ArchiveGotoResolver = (goto: SourceElement) => ArchiveGotoStatus;

/**
 * Resolves Goto targets within the owning document. Duplicate names or identities are preserved for review.
 * @param document - Standard Document root.
 * @param pages - Page identities for this document.
 * @returns A resolver for each standard Goto in the same document.
 */
export function createArchiveGotoResolver(document: SourceElement, pages: readonly OFDSourcePage[]): ArchiveGotoResolver {
  const targets = createArchiveTargetIndex(document, pages);

  /**
   * Classifies one retained jump target according to its standard form.
   * @param goto - Standard Goto effect.
   * @returns Classification independent of the action's scope.
   */
  return (goto) => {
    const target = goto.children.length === 1 && goto.children[0];
    if (!target || target.namespace !== ofdNamespace || goto.text.trim()) return "ambiguous";
    if (target.localName === "Dest") return targets.page(target);
    if (target.localName !== "Bookmark" || target.children.length || target.text.trim()) return "ambiguous";
    const name = target.attributes.get("Name")?.value;
    return targets.bookmark(name);
  };
}
