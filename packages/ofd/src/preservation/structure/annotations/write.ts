import { formatOFDBox, formatOFDNumber } from "../../../writer/format";
import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { ofdChildName, ofdElementName } from "../../xml/names";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import { editableSourceDocument, nextSourceObjectId } from "../documents";
import { readSourcePermissions } from "../../permissions/read";
import { readSourceAnnotationIndex, readSourceAnnotations } from "./read";
import type { OFDOwnedAnnotation, OFDSetOwnedAnnotationsChange } from "./types";

const types = new Set(["Link", "Path", "Highlight", "Stamp", "Watermark"]);
/** Document children that follow `Annotations` in the `Document.xsd` sequence. */
const following = ["CustomTags", "Attachments", "Extensions"];

/**
 * @param value - Arbitrary text.
 * @returns XML-escaped text or attribute value.
 */
export function escapeAnnotationText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * @param annotation - Untrusted owned annotation.
 * @param pages - Page IDs of the document.
 */
function validate(annotation: OFDOwnedAnnotation, pages: ReadonlySet<string>): void {
  const box = (value: { x: number; y: number; width: number; height: number }) =>
    [value?.x, value?.y, value?.width, value?.height].every(Number.isFinite) &&
    value.width > 0 &&
    value.height > 0;
  if (
    !annotation ||
    !pages.has(annotation.pageId) ||
    !types.has(annotation.type) ||
    typeof annotation.creator !== "string" ||
    !annotation.creator ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(annotation.lastModDate) ||
    typeof annotation.visible !== "boolean" ||
    typeof annotation.print !== "boolean" ||
    (annotation.remark !== undefined && typeof annotation.remark !== "string") ||
    !box(annotation.boundary) ||
    !Array.isArray(annotation.fills) ||
    annotation.fills.length > 1000 ||
    annotation.fills.some(
      fill =>
        !box(fill.boundary) ||
        fill.color.length !== 3 ||
        [...fill.color, fill.alpha].some(
          value => !Number.isInteger(value) || value < 0 || value > 255
        )
    ) ||
    Object.entries(annotation.parameters ?? {}).some(
      ([name, value]) => !name || typeof value !== "string"
    ) ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(
      annotation.creator +
        (annotation.remark ?? "") +
        Object.entries(annotation.parameters ?? {})
          .flat()
          .join("")
    )
  ) {
    throw new OFDSourceError("Invalid owned annotation.");
  }
}

/**
 * Serializes one owned annotation with a filled-rectangle appearance, its elements in the `ofd` prefix.
 * @param annotation - Validated annotation.
 * @param subtype - Ownership marker.
 * @param name - Names the `Annot` element in the file it goes into.
 * @param id - Allocates the next document-unique ID.
 * @returns Complete `Annot` XML.
 */
function serialize(
  annotation: OFDOwnedAnnotation,
  subtype: string,
  name: (local: string, opening?: boolean) => string,
  id: () => number
): string {
  const tag = ofdChildName;
  const parameters = Object.entries(annotation.parameters ?? {}).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const fills = annotation.fills.map(fill => {
    const { width, height } = fill.boundary;
    const w = formatOFDNumber(width);
    const h = formatOFDNumber(height);
    return (
      `<${tag("PathObject")} ID="${id()}" Boundary="${formatOFDBox(fill.boundary)}" Fill="true" Stroke="false">` +
      `<${tag("FillColor")} Value="${fill.color.join(" ")}" Alpha="${fill.alpha}"/>` +
      `<${tag("AbbreviatedData")}>M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} C</${tag("AbbreviatedData")}></${tag("PathObject")}>`
    );
  });
  return (
    `<${name("Annot")} ID="${id()}" Type="${annotation.type}" Creator="${escapeAnnotationText(annotation.creator)}" LastModDate="${annotation.lastModDate}"` +
    ` Subtype="${escapeAnnotationText(subtype)}" Visible="${annotation.visible}" Print="${annotation.print}" ReadOnly="false">` +
    (annotation.remark !== undefined
      ? `<${tag("Remark")}>${escapeAnnotationText(annotation.remark)}</${tag("Remark")}>`
      : "") +
    (parameters.length
      ? `<${tag("Parameters")}>${parameters.map(([name, value]) => `<${tag("Parameter")} Name="${escapeAnnotationText(name)}">${escapeAnnotationText(value)}</${tag("Parameter")}>`).join("")}</${tag("Parameters")}>`
      : "") +
    `<${tag("Appearance")} Boundary="${formatOFDBox(annotation.boundary)}">${fills.join("")}</${tag("Appearance")}></${name("Annot", false)}>`
  );
}

/**
 * @param entries - Archive.
 * @param stem - Path stem.
 * @returns First unused `stem-N.xml` path.
 */
export function freeAnnotationPath(entries: ReadonlyMap<string, Uint8Array>, stem: string): string {
  let index = 1;
  while (entries.has(`${stem}-${index}.xml`)) {
    index++;
  }
  return `${stem}-${index}.xml`;
}

/**
 * Replaces the annotations of one subtype: page files keep every other annotation byte for byte, page files left empty
 * leave the index, and an index and page files are created when the document had none.
 * @param base - Current source graph.
 * @param change - Complete owned set.
 * @param entries - Transaction-owned archive.
 */
export function setSourceOwnedAnnotations(
  base: SourceBase,
  change: OFDSetOwnedAnnotationsChange,
  entries: Map<string, Uint8Array>
): void {
  if (
    !change ||
    typeof change.subtype !== "string" ||
    !/^[^\u0000-\u001F"<>&]{1,128}$/u.test(change.subtype) ||
    !Array.isArray(change.annotations) ||
    change.annotations.length > 10_000
  ) {
    throw new OFDSourceError("Invalid owned annotations.");
  }

  const root = editableSourceDocument(base, change.documentPath);
  if (!readSourcePermissions(base, change.documentPath).annot) {
    if (change.annotations.length ||
      readSourceAnnotations(base, change.documentPath).some(annotation => annotation.subtype === change.subtype)) {
      throw new OFDSourceError("Document Annot permission does not allow changing annotations.");
    }
    return;
  }

  const pages = new Set(
    base.pages.filter(page => page.documentPath === change.documentPath).map(page => page.id)
  );

  for (const annotation of change.annotations) {
    validate(annotation, pages);
  }

  const index = readSourceAnnotationIndex(base, entries, change.documentPath);

  if (!index && !change.annotations.length) {
    return;
  }
  // New IDs start above both the declared maximum and any annotation ID, so damaged indexes cannot cause collisions.
  const existingIds = (index?.files ?? [])
    .flatMap(file =>
      sourceChildren(file.xml.root, "Annot").flatMap(node => [node, ...descendants(node)])
    )
    .map(node => Number(node.attributes.get("ID")?.value))
    .filter(Number.isSafeInteger);
  let next = Math.max(
    nextSourceObjectId(base, change.documentPath),
    ...existingIds.map(id => id + 1)
  );
  const first = next;
  const allocate = () => next++;
  const directory = change.documentPath.slice(0, change.documentPath.lastIndexOf("/") + 1);
  const indexPath = index?.path ?? freeAnnotationPath(entries, `${directory}Annots/Annotations`);
  const indexXml =
    index?.xml ??
    parseSourceXml(
      new TextEncoder().encode(`<ofd:Annotations xmlns:ofd="${ofdNamespace}"/>`),
      indexPath
    );
  const indexName = ofdElementName(indexXml.root);
  const indexEdits: SourceEdit[] = [];
  const added: string[] = [];

  for (const pageId of pages) {
    const owned = change.annotations.filter(annotation => annotation.pageId === pageId);
    const file = index?.files.find(candidate => candidate.pageId === pageId);

    if (!file) {
      if (!owned.length) {
        continue;
      }

      const path = freeAnnotationPath(entries, `${directory}Annots/Page_${pageId}`);
      const annots = owned
        .map(item => serialize(item, change.subtype, ofdChildName, allocate))
        .join("");
      entries.set(
        path,
        new TextEncoder().encode(
          `<ofd:PageAnnot xmlns:ofd="${ofdNamespace}">${annots}</ofd:PageAnnot>`
        )
      );
      added.push(
        `<${indexName("Page")} PageID="${pageId}"><${indexName("FileLoc", false)}>/${escapeAnnotationText(path)}</${indexName("FileLoc", false)}></${indexName("Page", false)}>`
      );
      continue;
    }

    const annots = sourceChildren(file.xml.root, "Annot");
    const mine = annots.filter(node => node.attributes.get("Subtype")?.value === change.subtype);

    if (!mine.length && !owned.length) {
      continue;
    }
    if (annots.length === mine.length && !owned.length) {
      // Nothing else is on this page: the page leaves the index and its file is removed.
      indexEdits.push({ start: file.entry.outerStart, end: file.entry.outerEnd, value: "" });
      entries.delete(file.path);
      continue;
    }

    const written = owned
      .map(item => serialize(item, change.subtype, ofdElementName(file.xml.root), allocate))
      .join("");
    const edits: SourceEdit[] = mine.map(node => ({
      start: node.outerStart,
      end: node.outerEnd,
      value: ""
    }));
    edits.push(
      file.xml.root.selfClosing
        ? {
            start: file.xml.root.insertAt,
            end: file.xml.root.contentAt,
            value: `>${written}</${file.xml.root.name}>`
          }
        : { start: file.xml.root.closeAt, end: file.xml.root.closeAt, value: written }
    );
    entries.set(file.path, new TextEncoder().encode(applySourceEdits(file.xml.text, edits)));
  }
  if (added.length) {
    indexEdits.push(
      indexXml.root.selfClosing
        ? {
            start: indexXml.root.insertAt,
            end: indexXml.root.contentAt,
            value: `>${added.join("")}</${indexXml.root.name}>`
          }
        : { start: indexXml.root.closeAt, end: indexXml.root.closeAt, value: added.join("") }
    );
  }
  if (indexEdits.length || !index) {
    entries.set(indexPath, new TextEncoder().encode(applySourceEdits(indexXml.text, indexEdits)));
  }
  // The Document references a new index and declares the highest new ID.
  const documentEdits: SourceEdit[] = [];

  if (!index) {
    const at =
      root.children.find(
        child => child.namespace === ofdNamespace && following.includes(child.localName)
      )?.outerStart ?? root.closeAt;
    const name = ofdElementName(root);
    documentEdits.push({
      start: at,
      end: at,
      value: `<${name("Annotations")}>/${escapeAnnotationText(indexPath)}</${name("Annotations", false)}>`
    });
  }
  if (next > first) {
    const maximum = sourceChild(sourceChild(root, "CommonData")!, "MaxUnitID")!;
    if (Number(maximum.text.trim()) < next - 1) {
      documentEdits.push({
        start: maximum.contentAt,
        end: maximum.closeAt,
        value: String(next - 1)
      });
    }
  }
  if (documentEdits.length) {
    entries.set(
      change.documentPath,
      new TextEncoder().encode(
        applySourceEdits(base.xml.get(change.documentPath)!.text, documentEdits)
      )
    );
  }
}

/**
 * @param node - Element.
 * @returns Every descendant element.
 */
function descendants(node: SourceElement): SourceElement[] {
  return node.children.flatMap(child => [child, ...descendants(child)]);
}
