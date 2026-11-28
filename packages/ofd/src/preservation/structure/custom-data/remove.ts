import { resolveSourceLocation } from "../../archive";
import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { editableSourceDocument } from "../documents";
import type { OFDRemoveCustomDataChange } from "../types";
import { loadCustomXml } from "./xml";

/**
 * Removes the payloads of the namespaces starting with a prefix and their CustomTags entries. A payload file another
 * remaining tag still points to stays.
 * @param base - Current source graph.
 * @param change - Document and namespace prefix.
 * @param entries - Private transaction-owned archive entries.
 */
export function removeSourceCustomData(
  base: SourceBase,
  change: OFDRemoveCustomDataChange,
  entries: Map<string, Uint8Array>
): void {
  if (typeof change.prefix !== "string" || !change.prefix) {
    throw new OFDSourceError("Invalid custom-data prefix.");
  }

  const root = editableSourceDocument(base, change.documentPath);
  const element = sourceChild(root, "CustomTags");
  const location = element?.text.trim();

  if (!element || !location) {
    return;
  }

  const listPath = resolveSourceLocation(change.documentPath, location);
  const list = loadCustomXml(entries, listPath);
  const tags = sourceChildren(list.root, "CustomTag");
  const dataOf = (tag: SourceElement) =>
    resolveSourceLocation(listPath, sourceChild(tag, "FileLoc")?.text.trim() ?? "");
  const removed = tags.filter(tag =>
    tag.attributes.get("NameSpace")?.value.startsWith(change.prefix)
  );
  const kept = tags.filter(tag => !removed.includes(tag));

  if (!removed.length) {
    return;
  }

  const keptData = new Set(kept.map(dataOf));

  for (const tag of removed) {
    if (!keptData.has(dataOf(tag))) {
      entries.delete(dataOf(tag));
    }
  }
  if (kept.length) {
    entries.set(
      listPath,
      new TextEncoder().encode(
        applySourceEdits(
          list.text,
          removed.map(tag => ({ start: tag.outerStart, end: tag.outerEnd, value: "" }))
        )
      )
    );
    return;
  }

  entries.delete(listPath);
  entries.set(
    change.documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(change.documentPath)!.text, [
        { start: element.outerStart, end: element.outerEnd, value: "" }
      ])
    )
  );
}
