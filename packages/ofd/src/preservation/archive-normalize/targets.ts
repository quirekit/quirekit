import type { OFDSourcePage } from "../types";
import { ofdNamespace, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";

/** Status of the document-local target named by one Goto. */
export type ArchiveGotoStatus = "present" | "missing" | "ambiguous";

/** Resolves an archive action's Goto against its owning document. */
export type ArchiveGotoResolver = (goto: SourceElement) => ArchiveGotoStatus;

/**
 * Compares ST_ID and ST_RefID by their integer values without introducing rounding.
 * @param value - Source attribute value.
 * @returns Its canonical eligible identity, or undefined if it cannot name an OFD page.
 */
function pageIdentity(value: string | undefined): string | undefined {
  const digits = /^\+?(\d+)$/u.exec(value?.trim() ?? "")?.[1]?.replace(/^0+(?=\d)/u, "");
  if (!digits || digits === "0" || digits.length > 10 || (digits.length === 10 && digits > "4294967295")) return;
  return digits;
}

/**
 * Resolves whether a destination page exists. Coordinate and event constraints are checked by conformance validation.
 * @param dest - A standard Dest.
 * @param ids - Counts of matching page identifiers in the current document.
 * @returns Whether the page is present, absent, or cannot be resolved unambiguously.
 */
function resolvePage(dest: SourceElement, ids: ReadonlyMap<string, number>): ArchiveGotoStatus {
  const id = pageIdentity(dest.attributes.get("PageID")?.value);
  if (!id || dest.children.some(child => child.namespace !== ofdNamespace)) return "ambiguous";
  const count = ids.get(id);
  return count === undefined ? "missing" : count === 1 ? "present" : "ambiguous";
}

/**
 * Resolves Goto targets within the owning document. Duplicate names or identities are preserved for review.
 * @param document - Standard Document root.
 * @param pages - Page identities for this document.
 * @returns A resolver for each standard Goto in the same document.
 */
export function createArchiveGotoResolver(document: SourceElement, pages: readonly OFDSourcePage[]): ArchiveGotoResolver {
  const ids = new Map<string, number>();
  for (const page of pages) {
    const id = pageIdentity(page.id);
    if (id) ids.set(id, (ids.get(id) ?? 0) + 1);
  }

  const bookmarks = new Map<string, ArchiveGotoStatus>();
  for (const book of sourceChildren(document, "Bookmarks")) {
    for (const bookmark of sourceChildren(book, "Bookmark")) {
      const name = bookmark.attributes.get("Name")?.value;
      if (name === undefined) continue;
      const dest = bookmark.children.length === 1 && bookmark.children[0];
      bookmarks.set(name, !bookmarks.has(name) && dest && dest.namespace === ofdNamespace && dest.localName === "Dest"
        ? resolvePage(dest, ids) : "ambiguous");
    }
  }

  /**
   * Classifies one retained jump target according to its standard form.
   * @param goto - Standard Goto effect.
   * @returns Classification independent of the action's scope.
   */
  return (goto) => {
    const target = goto.children.length === 1 && goto.children[0];
    if (!target || target.namespace !== ofdNamespace || goto.text.trim()) return "ambiguous";
    if (target.localName === "Dest") return resolvePage(target, ids);
    if (target.localName !== "Bookmark" || target.children.length || target.text.trim()) return "ambiguous";
    const name = target.attributes.get("Name")?.value;
    return name === undefined ? "ambiguous" : bookmarks.get(name) ?? "missing";
  };
}
