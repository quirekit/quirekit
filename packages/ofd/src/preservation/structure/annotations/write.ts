import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { ofdChildName, ofdElementName } from "../../xml/names";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import { editableSourceDocument, nextSourceObjectId } from "../documents";
import { readSourcePermissions } from "../../permissions/read";
import { readSourceAnnotationIndex, readSourceAnnotations } from "./read";
import type { OFDSetOwnedAnnotationsChange } from "./types";
import { escapeAnnotationText, validate, serialize } from "./appearance";

export { escapeAnnotationText } from "./appearance";

/** Document children that follow `Annotations` in the `Document.xsd` sequence. */
const following = ["CustomTags", "Attachments", "Extensions"];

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
 * @param archive - Internal, separately authorized append-only archive operation.
 */
export function setSourceOwnedAnnotations(
  base: SourceBase,
  change: OFDSetOwnedAnnotationsChange,
  entries: Map<string, Uint8Array>,
  archive = false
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

  // Management operations can only add fixed appearances in independent files. Ordinary edits
  // continue to require an editable root, regardless of the subtype supplied by the caller.
  const root = archive && base.documentType === "OFD-A" && base.signatureStatus === "absent"
    ? base.xml.get(change.documentPath)!.root : editableSourceDocument(base, change.documentPath);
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
    const file = archive ? undefined : index?.files.find(candidate => candidate.pageId === pageId);

    if (!file) {
      if (!owned.length) {
        continue;
      }

      const path = freeAnnotationPath(entries, `${directory}Annots/Page_${pageId}`);
      const annots = owned
        .map(item => serialize(item, change.subtype, ofdChildName, allocate, archive))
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
