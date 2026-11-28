import { resolveSourceLocation } from "../archive";
import { parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";

/**
 * Tells whether a document's own resource dictionaries declare an image media resource with this ID.
 * @param entries - Archive entries.
 * @param documentPath - Owning Document entry.
 * @param common - Its `CommonData`.
 * @param id - Resource ID.
 * @returns Whether an image `MultiMedia` of that ID exists.
 */
export function hasSourceDocumentImage(
  entries: ReadonlyMap<string, Uint8Array>,
  documentPath: string,
  common: SourceElement,
  id: number
): boolean {
  for (const path of sourceChildren(common, "DocumentRes").map(node =>
    resolveSourceLocation(documentPath, node.text.trim())
  )) {
    const data = entries.get(path);
    if (!data) {
      continue;
    }

    const group = sourceChild(parseSourceXml(data, path).root, "MultiMedias");

    if (
      group &&
      sourceChildren(group, "MultiMedia").some(
        node =>
          Number(node.attributes.get("ID")?.value) === id &&
          (node.attributes.get("Type")?.value ?? "Image") === "Image"
      )
    ) {
      return true;
    }
  }
  return false;
}
