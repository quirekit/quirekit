import { classifyArchiveClip } from "./clips/geometry";
import { ofdNamespace } from "../xml/parse";
import type { ArchiveFinding, ArchiveGraphics, ArchivePart } from "./types";

/**
 * Inspects native drawings, including templates and resource-registered composite graphics.
 * @param parts - Standard parts discovered during the package scan.
 * @param related - Actual package members connected to the entry point.
 * @returns Locations that need archive geometry processing or interpolate images.
 */
export function readArchiveGraphics(parts: ReadonlyMap<string, ArchivePart>, related: ReadonlySet<string>): ArchiveGraphics {
  const clips = new Set<string>(), text = new Set<string>();
  const interpolated: ArchiveFinding[] = [];
  for (const path of related) {
    const root = parts.get(path)?.root;
    if (!root) continue;
    const pending = [root];
    for (let index = 0; index < pending.length; index++) {
      const element = pending[index]!;
      if (element.namespace !== ofdNamespace) continue;
      for (const child of element.children) pending.push(child);
      if (element.localName === "Clips") {
        const owner = element.parent;
        // Only an actual partial shape may remain. A pending legacy attribute still needs conversion.
        if (!owner || owner.namespace !== ofdNamespace || element.attributes.has("TransFlag")
          || typeof classifyArchiveClip(owner, element) !== "object") clips.add(path);
      }
      if (element.localName === "TextObject") text.add(path);
      if (element.localName === "ImageObject") {
        const interpolate = element.attributes.get("Interpolate")?.value.trim();
        if (interpolate !== undefined && interpolate !== "false" && interpolate !== "0") {
          const id = element.attributes.get("ID")?.value;
          interpolated.push({ path, note: `图像${id ? ` ${id}` : ""}，Interpolate=${interpolate}` });
        }
      }
    }
  }
  return { clips: [...clips], text: [...text], interpolated };
}
