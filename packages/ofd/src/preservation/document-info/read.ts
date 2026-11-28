import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { OFDDocumentDates, OFDDocumentInfo } from "./types";

/** Editable fields and their DocInfo element names. */
export const documentInfoElements = {
  title: "Title",
  author: "Author",
  subject: "Subject",
  abstract: "Abstract",
  keywords: "Keywords"
} as const;

/**
 * Finds the DocBody that declares one document.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Owning DocBody.
 */
export function sourceDocumentBody(base: SourceBase, documentPath: string): SourceElement {
  const root = base.xml.get("OFD.xml")?.root;
  const body =
    root &&
    sourceChildren(root, "DocBody").find(node => {
      const location = sourceChild(node, "DocRoot")?.text.trim();
      return location !== undefined && resolveSourceLocation("OFD.xml", location) === documentPath;
    });

  if (!body) {
    throw new OFDSourceError(`Unknown OFD document: ${documentPath}`);
  }
  return body;
}

/**
 * Reads the editable document information, custom properties included.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Present fields; empty values are omitted.
 */
export function readSourceDocumentInfo(base: SourceBase, documentPath: string): OFDDocumentInfo {
  const info = sourceChild(sourceDocumentBody(base, documentPath), "DocInfo");
  if (!info) {
    return Object.freeze({});
  }

  const text = (name: string) => sourceChild(info, name)?.text.trim() || undefined;
  const keywords = sourceChild(info, "Keywords");
  const words = keywords
    ? sourceChildren(keywords, "Keyword")
        .map(word => word.text.trim())
        .filter(Boolean)
    : [];
  const customData = sourceCustomDataEntries(info).map(entry =>
    Object.freeze({ name: entry.name, value: entry.element.text })
  );
  return Object.freeze({
    ...(text("Title") ? { title: text("Title")! } : {}),
    ...(text("Author") ? { author: text("Author")! } : {}),
    ...(text("Subject") ? { subject: text("Subject")! } : {}),
    ...(text("Abstract") ? { abstract: text("Abstract")! } : {}),
    ...(words.length ? { keywords: Object.freeze(words) } : {}),
    ...(customData.length ? { customData: Object.freeze(customData) } : {})
  });
}

/**
 * Lists the `CustomData` entries of a DocInfo element.
 * @param info - DocInfo element.
 * @returns Entries with a name, in document order.
 */
export function sourceCustomDataEntries(
  info: SourceElement
): { readonly element: SourceElement; readonly name: string }[] {
  const container = sourceChild(info, "CustomDatas");
  return container
    ? sourceChildren(container, "CustomData").flatMap(element => {
        const name = element.attributes.get("Name")?.value;
        return name ? [{ element, name }] : [];
      })
    : [];
}

/**
 * Reads the creation and modification dates declared in DocInfo.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Present dates as written.
 */
export function readSourceDocumentDates(base: SourceBase, documentPath: string): OFDDocumentDates {
  const info = sourceChild(sourceDocumentBody(base, documentPath), "DocInfo");
  const text = (name: string) => (info && sourceChild(info, name)?.text.trim()) || undefined;
  return Object.freeze({
    ...(text("CreationDate") ? { creationDate: text("CreationDate")! } : {}),
    ...(text("ModDate") ? { modDate: text("ModDate")! } : {})
  });
}
