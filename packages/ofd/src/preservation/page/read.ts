import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import { findSourceEntryPath, resolveSourceLocation } from "../archive";
import { parseSourceBoundary, sameSourceBoundary } from "../model/boundary";
import type { OFDBox } from "../../model/types";
import type { SourceBase } from "../model/types";
import type { SourceElement } from "../xml/types";
import { OFDSourceError } from "../error";
import { readSourceContentBoxes } from "./content-box";
import type { OFDPageArea } from "./types";

/**
 * Resolves the complete page-area override before reading optional rectangles.
 * @param base - Current immutable archive graph.
 * @param pagePath - Existing physical page entry.
 * @returns Page, template or document geometry without altering source XML; the content box recorded for the page, if
 * any, replaces the XML one.
 */
export function readSourcePageArea(base: SourceBase, pagePath: string): OFDPageArea | undefined {
  let known = areas.get(base);
  if (!known) {
    areas.set(base, (known = new Map()));
  }
  if (!known.has(pagePath)) {
    known.set(pagePath, readPageArea(base, pagePath));
  }
  return known.get(pagePath);
}

/** Page areas already read from one immutable source graph; layout reads every page's area several times per revision. */
const areas = new WeakMap<SourceBase, Map<string, OFDPageArea | undefined>>();
/** Physical pages by entry path for one immutable source graph. */
const pageIndexes = new WeakMap<SourceBase, ReadonlyMap<string, SourceBase["pages"][number]>>();

/**
 * @param base - Immutable archive graph.
 * @param pagePath - Physical page entry.
 * @returns The page record, found through an index built once per graph.
 */
function sourcePage(base: SourceBase, pagePath: string): SourceBase["pages"][number] | undefined {
  let index = pageIndexes.get(base);
  if (!index) {
    pageIndexes.set(base, (index = new Map(base.pages.map(page => [page.path, page]))));
  }
  return index.get(pagePath);
}

/**
 * @param base - Current immutable archive graph.
 * @param pagePath - Existing physical page entry.
 * @returns The page's area as `readSourcePageArea` describes it.
 */
function readPageArea(base: SourceBase, pagePath: string): OFDPageArea | undefined {
  const page = sourcePage(base, pagePath);
  if (!page) {
    return undefined;
  }

  const area =
    sourceChild(base.xml.get(pagePath)!.root, "Area") ?? inheritedSourcePageArea(base, pagePath);
  const physical = area && sourceChild(area, "PhysicalBox");
  const content = area && sourceChild(area, "ContentBox");

  if (!physical) {
    return undefined;
  }
  // A recorded content box wins over the XML one, which readers clip the page to.
  const recorded = readSourceContentBoxes(base, page.documentPath).get(page.id);
  return Object.freeze({
    physicalBox: parseSourceBoundary(physical.text.trim()),
    ...(recorded
      ? { contentBox: recorded }
      : content
        ? { contentBox: parseSourceBoundary(content.text.trim()) }
        : {})
  });
}

/**
 * Finds the area a page inherits when it declares none: its first template's, else the document default.
 * @param base - Current immutable archive graph.
 * @param pagePath - Existing physical page entry.
 * @returns Template `Area` or document `PageArea`, ignoring the page's own `Area`.
 */
export function inheritedSourcePageArea(
  base: SourceBase,
  pagePath: string
): SourceElement | undefined {
  const page = sourcePage(base, pagePath);
  if (!page) {
    return undefined;
  }

  const common = sourceChild(base.xml.get(page.documentPath)!.root, "CommonData");
  return (
    templatePageArea(base, base.xml.get(pagePath)!.root, common, page.documentPath) ??
    (common && sourceChild(common, "PageArea"))
  );
}

/**
 * Tells whether a page can leave its paper to inheritance: the area it would inherit holds only a paper box, equal to
 * the given one. An inherited ContentBox would make readers such as WPS clip the page, so it rules inheritance out.
 * @param base - Current immutable archive graph.
 * @param pagePath - Existing physical page entry.
 * @param physicalBox - Paper the page should have.
 * @returns Whether omitting the page's own `Area` gives the same paper and nothing else.
 */
export function inheritsSourcePaper(
  base: SourceBase,
  pagePath: string,
  physicalBox: OFDBox
): boolean {
  const inherited = inheritedSourcePageArea(base, pagePath);
  const children = inherited
    ? inherited.children.filter(child => child.namespace === ofdNamespace)
    : [];

  if (
    children.length !== 1 ||
    children[0]!.localName !== "PhysicalBox" ||
    children[0]!.children.length
  ) {
    return false;
  }
  return sameSourceBoundary(parseSourceBoundary(children[0]!.text.trim()), physicalBox);
}

/**
 * Reads template inheritance in the page's declared template order.
 * @param base - Immutable archive entries.
 * @param page - Physical page root.
 * @param common - Document template declarations.
 * @param documentPath - Reference resolution owner.
 * @returns First declared template area, when present.
 */
function templatePageArea(
  base: SourceBase,
  page: SourceElement,
  common: SourceElement | undefined,
  documentPath: string
): SourceElement | undefined {
  const declarations = common ? sourceChildren(common, "TemplatePage") : [];
  for (const template of sourceChildren(page, "Template")) {
    const id = template.attributes.get("TemplateID")?.value;
    const location = declarations
      .find(entry => entry.attributes.get("ID")?.value === id)
      ?.attributes.get("BaseLoc")?.value;

    if (!location) {
      throw new OFDSourceError("Missing page-area template reference.");
    }

    const path =
      findSourceEntryPath(base.entries, resolveSourceLocation(documentPath, location)) ?? "";
    const bytes = base.entries.get(path);

    if (!bytes) {
      throw new OFDSourceError("Missing page-area template entry.");
    }

    const root = parseSourceXml(bytes, path).root;

    if (root.namespace !== ofdNamespace || root.localName !== "Page") {
      throw new OFDSourceError("Invalid page-area template root.");
    }

    const area = sourceChild(root, "Area");

    if (area) {
      return area;
    }
  }
  return undefined;
}
