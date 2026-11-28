import { OFDSourceError } from "../../error";
import type { IndexedSourceObject, SourceBase } from "../../model/types";
import { sourceResources } from "../../resources/read";
import { sourceChild } from "../../xml/parse";

/**
 * Finds the 8-bit RGB colour space a page can reference when its document declares a default colour space,
 * so explicit colours never inherit a non-RGB default.
 * @param base - Source graph.
 * @param documentPath - Document entry.
 * @param pagePath - Page entry.
 * @returns Resource ID, or undefined when the document has no default colour space.
 */
export function sourcePageRGBSpace(
  base: SourceBase,
  documentPath: string,
  pagePath: string
): string | undefined {
  const common = sourceChild(base.xml.get(documentPath)!.root, "CommonData");
  if (!(common && sourceChild(common, "DefaultCS")?.text.trim())) {
    return undefined;
  }
  // Resource lookup only reads the owning page and document of the entry.
  const resources = sourceResources(base, {
    object: { documentPath, pagePath }
  } as IndexedSourceObject);

  for (const [id, resource] of resources) {
    if (
      resource.node.localName === "ColorSpace" &&
      resource.node.attributes.get("Type")?.value === "RGB" &&
      (resource.node.attributes.get("BitsPerComponent")?.value ?? "8") === "8"
    ) {
      return id;
    }
  }

  throw new OFDSourceError("颜色修改需要页面可用的 8 位 RGB 颜色空间；原始颜色已保留。");
}
