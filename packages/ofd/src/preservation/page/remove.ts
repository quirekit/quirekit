import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { editableSourceDocument } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { sourcePageEntry } from "./insert";
import type { OFDRemovePageChange } from "./types";

/**
 * Unlists and deletes an empty page; resources it referenced stay because other pages may share them.
 * @param base - Current source graph.
 * @param change - Validated page removal intent.
 * @param entries - Transaction-owned archive entries.
 */
export function removeSourcePage(
  base: SourceBase,
  change: OFDRemovePageChange,
  entries: Map<string, Uint8Array>
): void {
  const page = base.pages.find(entry => entry.path === change.pagePath);
  if (!page) {
    throw new OFDSourceError("Unknown physical page.");
  }

  const document = editableSourceDocument(base, page.documentPath);

  if (base.pages.filter(entry => entry.documentPath === page.documentPath).length < 2) {
    throw new OFDSourceError("A document requires at least one page.");
  }

  const content = sourceChild(base.xml.get(page.path)!.root, "Content");

  if (
    content &&
    (content.children.some(child => child.localName !== "Layer") ||
      content.children.some(layer => layer.children.length > 0))
  ) {
    throw new OFDSourceError("Only pages without drawing content can be removed.");
  }
  if (
    referencesPage(document, page.id) ||
    annotatedPage(base, document, page.documentPath, page.id)
  ) {
    throw new OFDSourceError("Page is referenced by navigation or annotations.");
  }

  const pages = sourceChild(document, "Pages")!;
  const entry = sourcePageEntry(pages, page.documentPath, page.path);
  entries.set(
    page.documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(page.documentPath)!.text, [
        { start: entry.outerStart, end: entry.outerEnd, value: "" }
      ])
    )
  );
  entries.delete(page.path);
}

/**
 * Finds page destinations in outlines, actions and other document declarations outside the page list.
 * @param document - Document root.
 * @param id - Page ID.
 * @returns Whether any declaration targets the page.
 */
function referencesPage(document: SourceElement, id: string): boolean {
  const pending = document.children.filter(child => child.localName !== "Pages");
  while (pending.length) {
    const node = pending.pop()!;
    if (node.attributes.get("PageID")?.value === id) {
      return true;
    }
    pending.push(...node.children);
  }
  return false;
}

/**
 * Checks the standard annotation index for entries of one page.
 * @param base - Current source graph.
 * @param document - Document root.
 * @param documentPath - Reference resolution owner.
 * @param id - Page ID.
 * @returns Whether annotations are declared for the page.
 */
function annotatedPage(
  base: SourceBase,
  document: SourceElement,
  documentPath: string,
  id: string
): boolean {
  const location = sourceChild(document, "Annotations")?.text.trim();
  if (!location) {
    return false;
  }

  const path = resolveSourceLocation(documentPath, location);
  const bytes = base.entries.get(path);

  if (!bytes) {
    return false;
  }
  return sourceChildren(parseSourceXml(bytes, path).root, "Page").some(
    node => node.attributes.get("PageID")?.value === id
  );
}
