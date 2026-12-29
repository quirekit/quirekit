import type { OFDSourcePage } from "../types";
import { ofdNamespace, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { ArchiveGotoStatus } from "./types";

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
 * Resolve both native and frozen link targets in the owning document before allocating new IDs.
 * @param document - Standard Document root.
 * @param pages - Page identities for this document.
 * @returns Document-local checks shared by normalization and received-file audits.
 */
export function createArchiveTargetIndex(document: SourceElement, pages: readonly OFDSourcePage[]) {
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

  /** @param name - Exact local bookmark name. @returns Its destination status. */
  function bookmark(name: string | undefined): ArchiveGotoStatus {
    return name === undefined ? "ambiguous" : bookmarks.get(name) ?? "missing";
  }

  /**
   * Check only the recognized destination parameters. Their spelling is an implementation
   * choice. A standard static appearance alone need not carry these private fields.
   * @param note - Original or received annotation.
   * @returns Whether each declared local target resolves uniquely and consistently.
   */
  function validLink(note: SourceElement): boolean {
    const values = new Map<string, string>();
    for (const group of sourceChildren(note, "Parameters")) {
      for (const field of sourceChildren(group, "Parameter")) {
        const name = field.attributes.get("Name")?.value;
        if (name !== "目标页面" && name !== "目标位置" && name !== "目标书签") continue;
        if (field.children.length || !field.text.trim() || values.has(name)) return false;
        values.set(name, field.text);
      }
    }
    if (!values.size) return true;
    if (note.attributes.get("Type")?.value !== "Link") return false;
    if (values.has("目标书签")) return values.size === 1 && bookmark(values.get("目标书签")) === "present";
    const page = pageIdentity(values.get("目标页面"));
    if (values.has("目标页面") && (!page || ids.get(page) !== 1)) return false;
    const dest = values.get("目标位置");
    if (!dest) return !!page;
    try {
      const data: unknown = JSON.parse(dest);
      if (!data || typeof data !== "object" || !("PageID" in data) || typeof data.PageID !== "string") return false;
      const target = pageIdentity(data.PageID);
      return !!target && ids.get(target) === 1 && (!page || target === page);
    } catch {
      return false;
    }
  }

  /** @param dest - Native Dest element. @returns Its local page status. */
  function page(dest: SourceElement): ArchiveGotoStatus {
    return resolvePage(dest, ids);
  }

  return { bookmark, validLink, page };
}
