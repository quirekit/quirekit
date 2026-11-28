import { resolveSourceLocation } from "../archive";
import type { SourceBase } from "../model/types";
import { readSourcePageArea } from "../page/read";
import { readSourceFonts } from "../structure/font-files";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { OFDDocumentOverview, OFDOverviewLayer } from "./types";

/** Drawing elements counted in a layer. */
const drawings = new Set(["TextObject", "PathObject", "ImageObject", "CompositeObject"]);

/**
 * Reads a Document's pages with their paper and layers, and the fonts it declares.
 * @param base - Source graph.
 * @param documentPath - Document entry.
 * @returns The overview.
 */
export function readSourceDocumentOverview(
  base: SourceBase,
  documentPath: string
): OFDDocumentOverview {
  const pages = base.pages
    .filter(page => page.documentPath === documentPath)
    .map(page => {
      const content = sourceChild(base.xml.get(page.path)!.root, "Content");
      const layers: OFDOverviewLayer[] = (content ? sourceChildren(content, "Layer") : []).map(
        layer => {
          const id = layer.attributes.get("ID")?.value;
          return Object.freeze({
            ...(id ? { id } : {}),
            type: layer.attributes.get("Type")?.value ?? "Body",
            drawings: count(layer)
          });
        }
      );
      const area = readSourcePageArea(base, page.path);
      return Object.freeze({
        id: page.id,
        path: page.path,
        ...(area ? { physicalBox: area.physicalBox } : {}),
        layers: Object.freeze(layers)
      });
    });
  const fonts = readSourceFonts(base, documentPath).map(font => {
    const bytes = font.path ? base.entries.get(font.path)?.length : undefined;
    return Object.freeze({
      id: font.id,
      name: font.name,
      embedded: bytes !== undefined,
      ...(bytes !== undefined ? { bytes } : {})
    });
  });
  // The main entry's DocBody whose DocRoot names this Document carries its identifier.
  const body = sourceChildren(base.xml.get("OFD.xml")!.root, "DocBody").find(item => {
    const root = sourceChild(item, "DocRoot")?.text.trim();
    return root !== undefined && resolveSourceLocation("OFD.xml", root) === documentPath;
  });
  const docId = body && sourceChild(sourceChild(body, "DocInfo") ?? body, "DocID")?.text.trim();
  return Object.freeze({
    documentPath,
    ...(docId ? { docId } : {}),
    pages: Object.freeze(pages),
    fonts: Object.freeze(fonts)
  });
}

/**
 * @param group - Layer or page block.
 * @returns Drawings inside it, through nested page blocks.
 */
function count(group: SourceElement): number {
  return group.children.reduce(
    (sum, node) =>
      node.namespace !== ofdNamespace
        ? sum
        : node.localName === "PageBlock"
          ? sum + count(node)
          : sum + Number(drawings.has(node.localName)),
    0
  );
}
