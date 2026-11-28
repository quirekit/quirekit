import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sourceChild, sourceChildren } from "../xml/parse";
import type { OFDPageTemplate } from "./types";

/**
 * Lists the template pages a document declares and the pages that reference each.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Templates in declaration order.
 */
export function readSourcePageTemplates(
  base: SourceBase,
  documentPath: string
): readonly OFDPageTemplate[] {
  const root = base.xml.get(documentPath)?.root;
  if (!root || !base.documents.has(documentPath)) {
    throw new OFDSourceError(`Unknown OFD document: ${documentPath}`);
  }

  const common = sourceChild(root, "CommonData");
  const pages = base.pages.filter(page => page.documentPath === documentPath);
  return Object.freeze(
    (common ? sourceChildren(common, "TemplatePage") : []).map(node => {
      const id = node.attributes.get("ID")?.value ?? "";
      return Object.freeze({
        id,
        name: node.attributes.get("Name")?.value,
        zOrder:
          node.attributes.get("ZOrder")?.value === "Foreground"
            ? ("Foreground" as const)
            : ("Background" as const),
        pages: Object.freeze(
          pages
            .filter(page =>
              sourceChildren(base.xml.get(page.path)!.root, "Template").some(
                reference => reference.attributes.get("TemplateID")?.value === id
              )
            )
            .map(page => page.path)
        )
      });
    })
  );
}

/**
 * Resolves the content entry of a declared template.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @param id - Template ID.
 * @returns Content entry path, if declared.
 */
export function sourcePageTemplateEntry(
  base: SourceBase,
  documentPath: string,
  id: string
): string | undefined {
  const common = sourceChild(base.xml.get(documentPath)!.root, "CommonData");
  const node =
    common &&
    sourceChildren(common, "TemplatePage").find(entry => entry.attributes.get("ID")?.value === id);
  const location = node?.attributes.get("BaseLoc")?.value;
  return location ? resolveSourceLocation(documentPath, location) : undefined;
}
