import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import { parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { OFDSetDocumentMediaChange } from "./types";

/** Attributes through which drawings and resources reference a resource ID. */
const referenceAttributes = ["ResourceID", "Mask", "Substitution"];

/**
 * Removes a document media declaration and its file, unless a drawing or resource of the document still uses it.
 * @param base - Current graph.
 * @param change - Media intent.
 * @param common - Document common data.
 * @param entries - Archive.
 */
export function removeMedia(
  base: SourceBase,
  change: OFDSetDocumentMediaChange,
  common: SourceElement,
  entries: Map<string, Uint8Array>
): void {
  const id = Number(change.id);
  if (!Number.isSafeInteger(id) || id <= 0 || String(id) !== change.id) {
    throw new OFDSourceError("Invalid document media.");
  }
  for (const path of sourceChildren(common, "DocumentRes").map(node =>
    resolveSourceLocation(change.documentPath, node.text.trim())
  )) {
    const resource = parseSourceXml(entries.get(path) ?? new Uint8Array(), path);
    const root = resource.root;
    const group = sourceChild(root, "MultiMedias");
    const media =
      group &&
      sourceChildren(group, "MultiMedia").find(
        node => Number(node.attributes.get("ID")?.value) === id
      );

    if (!group || !media) {
      continue;
    }
    if (referenced(entries, change.documentPath, id)) {
      throw new OFDSourceError("Document media is still referenced.");
    }

    const location = sourceChild(media, "MediaFile")?.text.trim();

    if (location) {
      entries.delete(
        resolveSourceLocation(
          resolveSourceLocation(path, `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`),
          location
        )
      );
    }
    // A media list may not be empty (Res.xsd); the last declaration takes its list with it.
    const target = sourceChildren(group, "MultiMedia").length === 1 ? group : media;
    entries.set(
      path,
      new TextEncoder().encode(
        applySourceEdits(resource.text, [
          { start: target.outerStart, end: target.outerEnd, value: "" }
        ])
      )
    );
    return;
  }

  throw new OFDSourceError("Unknown document media.");
}

/**
 * Tells whether any XML entry of the document references a resource ID.
 * @param entries - Archive.
 * @param documentPath - Owning Document entry.
 * @param id - Resource ID.
 * @returns Whether a reference remains.
 */
function referenced(
  entries: ReadonlyMap<string, Uint8Array>,
  documentPath: string,
  id: number
): boolean {
  const directory = documentPath.slice(0, documentPath.lastIndexOf("/") + 1);
  const pattern = new RegExp(
    `\\b(?:${referenceAttributes.join("|")})\\s*=\\s*["']\\s*0*${id}\\s*["']`,
    "u"
  );

  for (const [path, data] of entries) {
    if (
      path.startsWith(directory) &&
      path.endsWith(".xml") &&
      pattern.test(new TextDecoder().decode(data))
    ) {
      return true;
    }
  }
  return false;
}
