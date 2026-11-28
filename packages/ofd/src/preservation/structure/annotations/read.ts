import { resolveSourceLocation } from "../../archive";
import { OFDSourceError } from "../../error";
import { parseSourceBoundary } from "../../model/boundary";
import type { SourceBase } from "../../model/types";
import { parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceElement, SourceXml } from "../../xml/types";
import type { OFDSourceAnnotation } from "./types";

/** One page entry of a document's annotation index. */
export interface SourceAnnotationFile {
  /** Native page ID. */
  readonly pageId: string;
  /** Index `Page` element. */
  readonly entry: SourceElement;
  /** Resolved `PageAnnot` entry. */
  readonly path: string;
  /** Parsed page annotation file. */
  readonly xml: SourceXml;
}

/** A document's annotation index and its page files. */
export interface SourceAnnotationIndex {
  /** Resolved index entry. */
  readonly path: string;
  /** Parsed index. */
  readonly xml: SourceXml;
  /** Page files in index order. */
  readonly files: readonly SourceAnnotationFile[];
}

/**
 * @param value - Reference text.
 * @returns Normalized ID text.
 */
const reference = (value: string | undefined) => (value ?? "").trim();

/**
 * Reads the standard annotation index of a document and the page files it lists.
 * @param base - Current source graph.
 * @param entries - Current archive entries.
 * @param documentPath - Owning Document.
 * @returns The index, or undefined when the document declares none.
 */
export function readSourceAnnotationIndex(
  base: SourceBase,
  entries: ReadonlyMap<string, Uint8Array>,
  documentPath: string
): SourceAnnotationIndex | undefined {
  const root = base.xml.get(documentPath)?.root;
  if (!root || !base.documents.has(documentPath)) {
    throw new OFDSourceError(`Unknown OFD document: ${documentPath}`);
  }

  const location = sourceChild(root, "Annotations")?.text.trim();

  if (!location) {
    return undefined;
  }

  const path = resolveSourceLocation(documentPath, location);
  const bytes = entries.get(path);

  if (!bytes) {
    throw new OFDSourceError(`Missing annotation index: ${path}`);
  }

  const xml = parseSourceXml(bytes, path);

  if (xml.root.localName !== "Annotations") {
    throw new OFDSourceError("Invalid annotation index.");
  }

  const files = sourceChildren(xml.root, "Page").map(entry => {
    const file = resolveSourceLocation(path, sourceChild(entry, "FileLoc")?.text.trim() ?? "");
    const data = entries.get(file);

    if (!data) {
      throw new OFDSourceError(`Missing page annotations: ${file}`);
    }

    const page = parseSourceXml(data, file);

    if (page.root.localName !== "PageAnnot") {
      throw new OFDSourceError("Invalid page annotations.");
    }
    return {
      pageId: reference(entry.attributes.get("PageID")?.value),
      entry,
      path: file,
      xml: page
    };
  });
  return { path, xml, files };
}

/**
 * @param node - Element with a boolean attribute.
 * @param name - Attribute.
 * @param fallback - Standard default.
 * @returns Its value.
 */
function flag(node: SourceElement, name: string, fallback: boolean): boolean {
  const value = node.attributes.get(name)?.value.trim();
  return value === undefined ? fallback : value === "true" || value === "1";
}

/**
 * Lists every annotation of a document without interpreting appearances.
 * @param base - Current source graph.
 * @param documentPath - Owning Document.
 * @returns Annotations in index and file order.
 */
export function readSourceAnnotations(
  base: SourceBase,
  documentPath: string
): readonly OFDSourceAnnotation[] {
  const index = readSourceAnnotationIndex(base, base.entries, documentPath);
  return Object.freeze(
    (index?.files ?? []).flatMap(file =>
      sourceChildren(file.xml.root, "Annot").map(node => {
        const attribute = (name: string) => node.attributes.get(name)?.value;
        const remark = sourceChild(node, "Remark")?.text;
        const parameters = sourceChild(node, "Parameters");
        const boundary = sourceChild(node, "Appearance")?.attributes.get("Boundary")?.value;
        const subtype = attribute("Subtype");
        const creator = attribute("Creator");
        const lastModDate = attribute("LastModDate");
        const annotation: OFDSourceAnnotation = {
          pageId: file.pageId,
          id: attribute("ID") ?? "",
          type: attribute("Type") ?? "",
          ...(subtype !== undefined ? { subtype } : {}),
          ...(creator !== undefined ? { creator } : {}),
          ...(lastModDate !== undefined ? { lastModDate } : {}),
          visible: flag(node, "Visible", true),
          print: flag(node, "Print", true),
          ...(remark !== undefined ? { remark } : {}),
          parameters: Object.freeze(
            Object.fromEntries(
              (parameters ? sourceChildren(parameters, "Parameter") : []).map(parameter => [
                parameter.attributes.get("Name")?.value ?? "",
                parameter.text
              ])
            )
          ),
          ...(boundary ? { boundary: parseSourceBoundary(boundary) } : {}),
          readOnly: flag(node, "ReadOnly", true),
          noZoom: flag(node, "NoZoom", false),
          noRotate: flag(node, "NoRotate", false)
        };
        return Object.freeze(annotation);
      })
    )
  );
}
