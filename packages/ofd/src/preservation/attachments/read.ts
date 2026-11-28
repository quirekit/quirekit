import { findSourceEntryPath, resolveSourceLocation } from "../archive";
import type { SourceBase } from "../model/types";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { OFDSourceAttachment } from "./types";

/**
 * Lists the attachments every document declares, reading each attachment list as it is in the package. A list or entry
 * that cannot be read is left out rather than failing the document.
 * @param base - Current source graph.
 * @returns Attachments in document and list order.
 */
export function readSourceAttachments(base: SourceBase): readonly OFDSourceAttachment[] {
  const result: OFDSourceAttachment[] = [];
  for (const documentPath of base.documents.keys()) {
    const location = sourceChild(base.xml.get(documentPath)!.root, "Attachments")?.text.trim();
    if (!location) {
      continue;
    }

    let listPath: string | undefined;

    try {
      listPath = findSourceEntryPath(base.entries, resolveSourceLocation(documentPath, location));
    } catch {
      continue;
    }

    const bytes = listPath && base.entries.get(listPath);

    if (!listPath || !bytes) {
      continue;
    }

    let root;

    try {
      root = parseSourceXml(bytes, listPath).root;
    } catch {
      continue;
    }
    if (root.namespace !== ofdNamespace || root.localName !== "Attachments") {
      continue;
    }
    for (const entry of sourceChildren(root, "Attachment")) {
      const attribute = (name: string) => entry.attributes.get(name)?.value;
      const id = attribute("ID");
      const name = attribute("Name");
      const file = sourceChild(entry, "FileLoc")?.text.trim();

      if (!id || name === undefined) {
        continue;
      }

      let path: string | undefined;
      // FileLoc resolves against the attachment list that declares it.
      try {
        path = file
          ? (findSourceEntryPath(base.entries, resolveSourceLocation(listPath, file)) ??
            resolveSourceLocation(listPath, file))
          : undefined;
      } catch {
        path = undefined;
      }

      const size = Number(attribute("Size"));
      const visible = attribute("Visible");
      const format = attribute("Format");
      const creationDate = attribute("CreationDate");
      const modificationDate = attribute("ModDate");
      result.push(
        Object.freeze({
          documentPath,
          id,
          name,
          ...(format ? { format } : {}),
          ...(creationDate ? { creationDate } : {}),
          ...(modificationDate ? { modificationDate } : {}),
          ...(attribute("Size") !== undefined && Number.isFinite(size) && size >= 0
            ? { size }
            : {}),
          visible: visible !== "false" && visible !== "0",
          usage: attribute("Usage") ?? "none",
          ...(path ? { path } : {}),
          present: !!path && base.entries.has(path)
        })
      );
    }
  }
  return Object.freeze(result);
}
