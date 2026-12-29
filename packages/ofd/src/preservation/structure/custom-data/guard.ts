import type { SourceBase } from "../../model/types";
import { readSourceCustomTags } from "./read";
import { loadCustomXml } from "./xml";
import { readSourceObjectTags } from "./objects";

/**
 * Recheck only established bindings after a structural edit can move or retire their targets.
 * Unknown business payloads stay opaque. A reference that was valid must still resolve.
 * @param previous - Graph with the original references.
 * @param next - Proposed graph, not yet published.
 */
export function preserveObjectRefs(previous: SourceBase, next: SourceBase): void {
  for (const path of previous.documents.keys()) {
    let tags;
    try { tags = readSourceCustomTags(previous, path); }
    catch { continue; }
    for (const tag of tags) {
      try {
        // Most tags hold text-only application records. Skip them without interpreting their contents.
        const xml = loadCustomXml(previous.entries, tag.filePath);
        if (!xml.root.children.length || !readSourceObjectTags(previous, path, tag.namespace)) continue;
      } catch { continue; }
      readSourceObjectTags(next, path, tag.namespace);
    }
  }
}
