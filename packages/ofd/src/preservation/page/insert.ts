import { readSourceContentBoxes, writeSourceContentBox } from "./content-box";
import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { editableSourceDocument, nextSourceObjectId } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { copySourceElement, relativeSourceLocation, sourcePrefix } from "./copy";
import type { OFDInsertPageChange } from "./types";
import { inheritsSourcePaper } from "./read";
import { parseSourceBoundary } from "../model/boundary";

/**
 * Chooses the deterministic package entry of a page inserted with a given ID.
 * @param entries - Current archive entries.
 * @param documentPath - Owning Document entry.
 * @param id - New page ID.
 * @returns Unused page content entry path.
 */
export function sourceInsertedPagePath(
  entries: ReadonlyMap<string, Uint8Array>,
  documentPath: string,
  id: string
): string {
  const directory = documentPath.slice(0, documentPath.lastIndexOf("/") + 1);
  for (let suffix = 0; ; suffix++) {
    const path = `${directory}Pages/Page_${id}${suffix ? `_${suffix}` : ""}/Content.xml`;
    if (!entries.has(path)) {
      return path;
    }
  }
}

/**
 * Lists a new empty page after its source page, copying template references and any page-area override.
 * @param base - Current source graph.
 * @param change - Validated page insertion intent.
 * @param entries - Transaction-owned archive entries.
 */
export function insertSourcePage(
  base: SourceBase,
  change: OFDInsertPageChange,
  entries: Map<string, Uint8Array>
): void {
  const source = base.pages.find(page => page.path === change.afterPagePath);
  if (!source) {
    throw new OFDSourceError("Unknown physical page.");
  }

  const document = editableSourceDocument(base, source.documentPath);
  const id = Number(change.id);

  if (
    !Number.isSafeInteger(id) ||
    String(id) !== change.id ||
    id < nextSourceObjectId(base, source.documentPath) ||
    !Number.isSafeInteger(id + 1)
  ) {
    throw new OFDSourceError("Page insertion requires a new numeric page ID.");
  }

  const path = sourceInsertedPagePath(entries, source.documentPath, change.id);
  const page = base.xml.get(source.path)!;
  // Inheritance is declared, not resolved: the new page names the same templates and area override as its source; an
  // override that only repeats the inherited paper is left out (GB/T 42133 6.2.3 b), the source page keeps its own.
  const scope = new Map([["ofd", ofdNamespace]]);
  const area = sourceChild(page.root, "Area");
  const inherited = [
    ...sourceChildren(page.root, "Template"),
    ...(area && !repeatsInheritedArea(base, source.path, area) ? [area] : [])
  ]
    .map(node => copySourceElement(page.text, node, scope))
    .join("");
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<ofd:Page xmlns:ofd="${ofdNamespace}">${inherited}` +
    `<ofd:Content><ofd:Layer ID="${id + 1}"></ofd:Layer></ofd:Content></ofd:Page>`;
  entries.set(path, new TextEncoder().encode(xml));
  // A recorded content box is inherited like the area override; the record's tag list already exists then.
  const recorded = readSourceContentBoxes(base, source.documentPath).get(source.id);

  if (recorded) {
    writeSourceContentBox(base, source.documentPath, change.id, recorded, entries);
  }

  const pages = sourceChild(document, "Pages")!;
  const entry = sourcePageEntry(pages, source.documentPath, source.path);
  const maximum = sourceChild(sourceChild(document, "CommonData")!, "MaxUnitID")!;
  const prefix = sourcePrefix(pages);
  entries.set(
    source.documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(source.documentPath)!.text, [
        {
          start: entry.outerEnd,
          end: entry.outerEnd,
          value: `<${prefix}Page ID="${id}" BaseLoc="${relativeSourceLocation(source.documentPath, path)}"/>`
        },
        { start: maximum.contentAt, end: maximum.closeAt, value: String(id + 1) }
      ])
    )
  );
}

/**
 * Finds the page-list entry that resolves to a physical page.
 * @param pages - Standard Pages element.
 * @param documentPath - Reference resolution owner.
 * @param pagePath - Physical page entry.
 * @returns Matching Page declaration.
 */
export function sourcePageEntry(
  pages: SourceElement,
  documentPath: string,
  pagePath: string
): SourceElement {
  const entry = sourceChildren(pages, "Page").find(
    node =>
      resolveSourceLocation(documentPath, node.attributes.get("BaseLoc")?.value ?? "") === pagePath
  );
  if (!entry) {
    throw new OFDSourceError("Unknown page list entry.");
  }
  return entry;
}

/**
 * @param base - Current source graph.
 * @param pagePath - Source page.
 * @param area - Its own `Area`.
 * @returns Whether the area holds only a paper box that the page would inherit unchanged without it.
 */
function repeatsInheritedArea(base: SourceBase, pagePath: string, area: SourceElement): boolean {
  const children = area.children.filter(child => child.namespace === ofdNamespace);
  if (
    children.length !== 1 ||
    children[0]!.localName !== "PhysicalBox" ||
    children[0]!.children.length
  ) {
    return false;
  }
  return inheritsSourcePaper(base, pagePath, parseSourceBoundary(children[0]!.text.trim()));
}
