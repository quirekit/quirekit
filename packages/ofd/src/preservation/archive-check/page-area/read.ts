import { findSourceEntryPath, resolveSourceLocation } from "../../archive";
import { OFDSourceError } from "../../error";
import { parseSourceBoundary } from "../../model/boundary";
import type { SourceBase } from "../../model/types";
import { ofdNamespace, parseSourceXml, sourceChildren } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import type { ArchiveDocumentPageAreas, ArchivePageArea, ArchivePageAreaChoice, ArchivePageAreaPage } from "./types";

const boxNames = ["PhysicalBox", "ApplicationBox", "ContentBox", "BleedBox"] as const;

/**
 * Resolves whole-area inheritance in the standard XML, independently of editor metadata.
 * @param base - Immutable package graph.
 * @returns Native page-area evidence with ambiguity preserved.
 */
export function readArchivePageAreaDocuments(base: SourceBase): readonly ArchiveDocumentPageAreas[] {
  const documents = new Map([...base.documents.keys()].map(path => {
    const commonNodes = sourceChildren(base.xml.get(path)!.root, "CommonData");
    const common = commonNodes.length === 1 ? commonNodes[0] : undefined;
    const declared = common ? readArea(common, "PageArea") ?? undefined : undefined;
    return [path, { path, declared, pages: [] as ArchivePageAreaPage[], resolveTemplate: templateResolver(base, path, common) }] as const;
  }));
  for (const { path, documentPath } of base.pages) {
    const document = documents.get(documentPath)!;
    const root = base.xml.get(path)!.root;
    const own = readArea(root, "Area"), template = document.resolveTemplate(root);
    const inherited = template === null ? document.declared : template;
    const effective = own === null ? inherited : own;
    document.pages.push({ root, path, own, template, effective });
  }
  return [...documents.values()].map(({ path, declared, pages }) => ({ path, declared, pages }));
}

/**
 * Builds a document-local lookup and decodes referenced templates at most once per template ID.
 * @param base - Source package entries.
 * @param documentPath - Owner of relative template paths.
 * @param common - Document common data.
 * @returns A resolver that only gives an inherited setting when it is unambiguous.
 */
function templateResolver(base: SourceBase, documentPath: string, common: SourceElement | undefined):
  (page: SourceElement) => ArchivePageAreaChoice {
  const declarations = new Map<string, string | undefined>();
  for (const declaration of common ? sourceChildren(common, "TemplatePage") : []) {
    const id = declaration.attributes.get("ID")?.value;
    if (id) declarations.set(id, declarations.has(id) ? undefined : declaration.attributes.get("BaseLoc")?.value);
  }
  const cache = new Map<string, ArchivePageAreaChoice>();

  /**
   * @param page - Physical page whose template references determine inheritance.
   * @returns Its single effective template setting, or an absence or unresolved marker.
   */
  function resolve(page: SourceElement): ArchivePageAreaChoice {
    let setting: ArchivePageArea | null = null;
    for (const reference of sourceChildren(page, "Template")) {
      const id = reference.attributes.get("TemplateID")?.value ?? "";
      if (!cache.has(id)) cache.set(id, readTemplateArea(base, documentPath, declarations.get(id)));
      const area = cache.get(id);
      // The standard gives no area precedence for referenced templates with different settings.
      if (area === undefined || area && setting && area.key !== setting.key) return undefined;
      setting ??= area;
    }
    return setting;
  }
  return resolve;
}

/**
 * @param base - Source package entries.
 * @param documentPath - Template path owner.
 * @param location - Unique declared BaseLoc for the referenced template.
 * @returns Area evidence from a recognized template page.
 */
function readTemplateArea(base: SourceBase, documentPath: string, location: string | undefined): ArchivePageAreaChoice {
  if (!location) return undefined;
  try {
    const path = findSourceEntryPath(base.entries, resolveSourceLocation(documentPath, location));
    const bytes = path === undefined ? undefined : base.entries.get(path);
    if (!bytes || path === undefined) return undefined;
    const root = parseSourceXml(bytes, path).root;
    return root.namespace === ofdNamespace && root.localName === "Page" ? readArea(root, "Area") : undefined;
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
    return undefined;
  }
}

/**
 * Reads one XML area while retaining the distinction between absence and invalid structure.
 * @param parent - Page, template or CommonData element.
 * @param name - Native child name.
 * @returns Validated complete area, null for absence or undefined for an ambiguous declaration.
 */
function readArea(parent: SourceElement, name: "Area" | "PageArea"): ArchivePageAreaChoice {
  const declarations = sourceChildren(parent, name);
  if (!declarations.length) return null;
  const element = declarations[0]!;
  if (declarations.length !== 1 || element.text.trim() || !hasOnlyNamespaceAttributes(element)) return undefined;
  const rectangles: (ReturnType<typeof parseSourceBoundary> | undefined)[] = [];
  let previous = -1;
  try {
    for (const box of element.children) {
      const index = boxNames.findIndex(value => value === box.localName);
      if (index <= previous || box.namespace !== ofdNamespace || box.children.length || !hasOnlyNamespaceAttributes(box)) return undefined;
      rectangles[index] = parseSourceBoundary(box.text);
      previous = index;
    }
  } catch (error) {
    if (!(error instanceof OFDSourceError)) throw error;
    return undefined;
  }
  const [physical, application, content, bleed] = rectangles;
  // The optional BleedBox takes the physical rectangle when omitted.
  return physical && { element, key: JSON.stringify([physical, application, content, bleed ?? physical]) };
}

/**
 * @param element - Native area container or rectangle.
 * @returns Whether the element has only standard XML namespace declarations.
 */
function hasOnlyNamespaceAttributes(element: SourceElement): boolean {
  return [...element.attributes.keys()].every(name => name === "xmlns" || name.startsWith("xmlns:"));
}
