import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { relativeSourceLocation } from "../page/copy";
import { editableSourceDocument, nextSourceObjectId } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import { serializePageTemplate } from "./paint";
import type { OFDSetPageTemplateChange } from "./types";

/**
 * @param element - Source element.
 * @returns Its namespace prefix with colon, or empty.
 */
const prefix = (element: SourceElement) =>
  element.name.includes(":") ? `${element.name.split(":")[0]}:` : "";

/**
 * @param element - Root of a parsed entry.
 * @returns Every declared ID in it.
 */
function declaredIds(element: SourceElement): string[] {
  const own = element.attributes.get("ID")?.value;
  return [...(own ? [own] : []), ...element.children.flatMap(declaredIds)];
}

/**
 * Creates, replaces or removes the named template page and keeps every page of the document, or the listed pages,
 * referencing it.
 * Step order: validate identities, write content, then edit the declaration, ID maximum and page references.
 * @param base - Current source graph.
 * @param change - Template intent.
 * @param entries - Transaction-owned archive.
 */
export function setSourcePageTemplate(
  base: SourceBase,
  change: OFDSetPageTemplateChange,
  entries: Map<string, Uint8Array>
): void {
  if (
    typeof change.name !== "string" ||
    !/^[^<>&"\u0000-\u001F]{1,64}$/u.test(change.name) ||
    (change.zOrder !== "Background" && change.zOrder !== "Foreground") ||
    (change.paths !== null &&
      change.paths !== undefined &&
      (!Array.isArray(change.paths) ||
        change.paths.length > 5000 ||
        typeof change.layerId !== "string")) ||
    (change.images !== undefined &&
      (!Array.isArray(change.paths) ||
        !Array.isArray(change.images) ||
        change.images.length > 5000 ||
        change.images.some(image => typeof image?.resourceId !== "string"))) ||
    (change.below !== undefined &&
      (!Array.isArray(change.below) || change.below.some(name => typeof name !== "string"))) ||
    (change.pages !== undefined &&
      (!Array.isArray(change.pages) || change.pages.some(path => typeof path !== "string")))
  ) {
    throw new OFDSourceError("Invalid page template.");
  }

  const document = editableSourceDocument(base, change.documentPath);
  const source = base.xml.get(change.documentPath)!;
  const common = sourceChild(document, "CommonData");

  if (!common) {
    throw new OFDSourceError("Document requires CommonData.");
  }

  const existing = sourceChildren(common, "TemplatePage").find(
    node => node.attributes.get("Name")?.value === change.name
  );
  const id = existing?.attributes.get("ID")?.value ?? change.templateId;
  const location = existing?.attributes.get("BaseLoc")?.value;
  const directory = change.documentPath.slice(0, change.documentPath.lastIndexOf("/") + 1);
  const contentPath = location
    ? resolveSourceLocation(change.documentPath, location)
    : `${directory}Tpls/Tpl_${id}/Content.xml`;
  const pages = base.pages.filter(page => page.documentPath === change.documentPath);
  const documentEdits: SourceEdit[] = [];
  const editPages = (edit: (root: SourceElement, path: string) => SourceEdit[]) => {
    for (const page of pages) {
      const xml = base.xml.get(page.path)!;
      const edits = edit(xml.root, page.path);
      if (edits.length) {
        entries.set(page.path, new TextEncoder().encode(applySourceEdits(xml.text, edits)));
      }
    }
  };
  const references = (root: SourceElement) =>
    sourceChildren(root, "Template").filter(
      node => node.attributes.get("TemplateID")?.value === id
    );

  if (change.paths === undefined) {
    if (!existing) {
      throw new OFDSourceError("Unknown page template.");
    }
  } else if (change.paths === null) {
    if (!existing) {
      return;
    }

    documentEdits.push({ start: existing.outerStart, end: existing.outerEnd, value: "" });
    entries.delete(contentPath);
    editPages(root =>
      references(root).map(node => ({ start: node.outerStart, end: node.outerEnd, value: "" }))
    );
  } else {
    // Identities: reused from this template's own content, or strictly above the document maximum.
    const next = nextSourceObjectId(base, change.documentPath);
    const seen = new Set<string>();
    const owned = new Set(
      existing && entries.get(contentPath)
        ? [id, ...declaredIds(parseSourceXml(entries.get(contentPath)!, contentPath).root)]
        : []
    );
    let maximum = next - 1;

    for (const value of [
      id,
      change.layerId,
      ...change.paths.map(path => path?.id),
      ...(change.images ?? []).map(image => image.id)
    ]) {
      const number = Number(value);

      if (
        typeof value !== "string" ||
        !Number.isSafeInteger(number) ||
        number <= 0 ||
        String(number) !== value ||
        seen.has(value) ||
        (!owned.has(value) && number < next)
      ) {
        throw new OFDSourceError("Duplicate or reserved page template ID.");
      }

      seen.add(value);
      maximum = Math.max(maximum, number);
    }
    if (!existing && entries.has(contentPath)) {
      throw new OFDSourceError("Page template entry already exists.");
    }

    const media = documentMedia(base, change.documentPath);

    if (
      (change.images ?? []).some(
        image =>
          !media.has(String(Number(image.resourceId))) ||
          String(Number(image.resourceId)) !== image.resourceId
      )
    ) {
      throw new OFDSourceError("Page template image requires a document media resource.");
    }

    entries.set(
      contentPath,
      new TextEncoder().encode(
        serializePageTemplate(change.layerId!, change.paths, change.zOrder, change.images)
      )
    );

    if (existing && existing.attributes.get("ZOrder")?.value !== change.zOrder) {
      // A template moving to the other side of page content changes its declared order; references move below.
      const attribute = existing.attributes.get("ZOrder");
      documentEdits.push(
        attribute
          ? { start: attribute.start, end: attribute.end, value: change.zOrder }
          : {
              start: existing.insertAt,
              end: existing.insertAt,
              value: ` ZOrder="${change.zOrder}"`
            }
      );
    }
    if (!existing) {
      const before = common.children.find(node => node.localName === "DefaultCS");
      const value = `<${prefix(common)}TemplatePage ID="${id}" Name="${change.name}" ZOrder="${change.zOrder}" BaseLoc="${relativeSourceLocation(change.documentPath, contentPath)}"/>`;
      documentEdits.push({
        start: before?.outerStart ?? common.closeAt,
        end: before?.outerStart ?? common.closeAt,
        value
      });
    }
    if (maximum >= next) {
      const node = sourceChild(common, "MaxUnitID")!;
      documentEdits.push({ start: node.contentAt, end: node.closeAt, value: String(maximum) });
    }
  }
  if (change.paths !== null) {
    const names = new Map(
      sourceChildren(common, "TemplatePage").map(node => [
        node.attributes.get("ID")?.value,
        node.attributes.get("Name")?.value
      ])
    );
    const listed = change.pages && new Set(change.pages);

    if (listed && [...listed].some(path => !pages.some(page => page.path === path))) {
      throw new OFDSourceError("Unknown page for the page template.");
    }

    editPages((root, path) => {
      const own = references(root);
      // Pages left out of an explicit list stop referencing the template.
      if (listed && !listed.has(path)) {
        return own.map(node => ({ start: node.outerStart, end: node.outerEnd, value: "" }));
      }
      if (own.length && own.every(node => node.attributes.get("ZOrder")?.value === change.zOrder)) {
        return [];
      }
      // References paint in order: background templates first, then foreground ones. A new background reference goes
      // after the others of its order, unless it is to paint below one of them.
      const others = sourceChildren(root, "Template").filter(node => !own.includes(node));
      const order = (node: SourceElement) =>
        node.attributes.get("ZOrder")?.value ??
        declaredOrder(common, node.attributes.get("TemplateID")?.value);
      const below = others.find(
        node =>
          order(node) === change.zOrder &&
          change.below?.includes(names.get(node.attributes.get("TemplateID")?.value) ?? "")
      );
      const lastBackground = others.filter(node => order(node) !== "Foreground").at(-1);
      // Template references lead the page (Template*, PageRes*, Area?, Content?); existing ones are never reordered.
      const at =
        below?.outerStart ??
        (change.zOrder === "Background"
          ? (lastBackground?.outerEnd ?? others[0]?.outerStart ?? root.contentAt)
          : (others.at(-1)?.outerEnd ?? root.contentAt));
      return [
        ...own.map(node => ({ start: node.outerStart, end: node.outerEnd, value: "" })),
        {
          start: at,
          end: at,
          value: `<${prefix(root)}Template TemplateID="${id}" ZOrder="${change.zOrder}"/>`
        }
      ];
    });
  }
  if (documentEdits.length) {
    entries.set(
      change.documentPath,
      new TextEncoder().encode(applySourceEdits(source.text, documentEdits))
    );
  }
}

/**
 * Lists the media resources a template page can draw: those of the document's public and document resources.
 * @param base - Current source graph.
 * @param documentPath - Owning Document entry.
 * @returns Media resource IDs.
 */
function documentMedia(base: SourceBase, documentPath: string): Set<string> {
  const common = sourceChild(base.xml.get(documentPath)!.root, "CommonData");
  const found = new Set<string>();

  for (const node of common
    ? [...sourceChildren(common, "PublicRes"), ...sourceChildren(common, "DocumentRes")]
    : []) {
    const path = resolveSourceLocation(documentPath, node.text.trim());
    const data = base.entries.get(path);

    if (!data) {
      continue;
    }
    for (const group of sourceChildren(parseSourceXml(data, path).root, "MultiMedias")) {
      for (const media of sourceChildren(group, "MultiMedia")) {
        found.add(String(Number(media.attributes.get("ID")?.value)));
      }
    }
  }
  return found;
}

/**
 * @param common - Document common data.
 * @param id - Template ID.
 * @returns The template's declared paint order.
 */
function declaredOrder(common: SourceElement, id: string | undefined): string {
  return (
    sourceChildren(common, "TemplatePage")
      .find(node => node.attributes.get("ID")?.value === id)
      ?.attributes.get("ZOrder")?.value ?? "Background"
  );
}
