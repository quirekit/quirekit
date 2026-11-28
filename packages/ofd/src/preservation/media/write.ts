import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { relativeSourceLocation } from "../page/copy";
import { editableSourceDocument, nextSourceObjectId } from "../structure/documents";
import { applySourceEdits } from "../xml/edits";
import { ofdElementName } from "../xml/names";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import type { OFDSetDocumentMediaChange } from "./types";

/** Attributes through which drawings and resources reference a resource ID. */
const referenceAttributes = ["ResourceID", "Mask", "Substitution"];
/** `CT_Res` children that follow `MultiMedias` (Res.xsd). */
const afterMedia = ["CompositeGraphicUnits"];
/** `CT_CommonData` children that follow `DocumentRes` (Document.xsd). */
const afterDocumentRes = ["TemplatePage", "DefaultCS"];
/** Largest image a single change stores. */
const maximumBytes = 64 * 1024 * 1024;

/**
 * Adds or removes one document media resource.
 * @param base - Current source graph.
 * @param change - Media intent.
 * @param entries - Transaction-owned archive.
 */
export function setSourceDocumentMedia(
  base: SourceBase,
  change: OFDSetDocumentMediaChange,
  entries: Map<string, Uint8Array>
): void {
  const document = editableSourceDocument(base, change.documentPath);
  const common = sourceChild(document, "CommonData");

  if (!common) {
    throw new OFDSourceError("Document requires CommonData.");
  }
  if (change.image === null) {
    removeMedia(base, change, common, entries);
  } else {
    addMedia(base, change, common, entries);
  }
}

/**
 * Writes the image file and its declaration, creating the document resource dictionary when there is none.
 * @param base - Current graph.
 * @param change - Media intent.
 * @param common - Document common data.
 * @param entries - Archive.
 */
function addMedia(
  base: SourceBase,
  change: OFDSetDocumentMediaChange,
  common: SourceElement,
  entries: Map<string, Uint8Array>
): void {
  const image = change.image;
  const id = Number(change.id);
  const next = nextSourceObjectId(base, change.documentPath);

  if (
    !image ||
    !(image.data instanceof Uint8Array) ||
    image.data.byteLength === 0 ||
    image.data.byteLength > maximumBytes ||
    (image.format !== "PNG" && image.format !== "JPEG") ||
    !matchesFormat(image.data, image.format) ||
    !Number.isSafeInteger(id) ||
    String(id) !== change.id ||
    id < next
  ) {
    throw new OFDSourceError("Invalid document media.");
  }

  const directory = change.documentPath.slice(0, change.documentPath.lastIndexOf("/") + 1);
  const documentEdits: SourceEdit[] = [];
  let path = sourceChildren(common, "DocumentRes").map(node =>
    resolveSourceLocation(change.documentPath, node.text.trim())
  )[0];

  if (!path) {
    // A document without its own resource dictionary gets one, referenced in the CommonData order.
    path = free(entries, `${directory}DocumentRes`, ".xml");
    entries.set(
      path,
      new TextEncoder().encode(
        `<?xml version="1.0" encoding="UTF-8"?>\n<ofd:Res xmlns:ofd="${ofdNamespace}" BaseLoc="Res"/>`
      )
    );
    const name = ofdElementName(common);
    const before = common.children.find(node => afterDocumentRes.includes(node.localName));
    const at = before?.outerStart ?? common.closeAt;
    documentEdits.push({
      start: at,
      end: at,
      value: `<${name("DocumentRes")}>${relativeSourceLocation(change.documentPath, path)}</${name("DocumentRes", false)}>`
    });
  }

  const resource = parseSourceXml(entries.get(path)!, path);
  const root = resource.root;

  if (root.namespace !== ofdNamespace || root.localName !== "Res") {
    throw new OFDSourceError("Invalid resource dictionary.");
  }

  const assetBase = resolveSourceLocation(
    path,
    `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`
  );
  const assetDirectory = assetBase.slice(0, assetBase.lastIndexOf("/") + 1);
  const file = free(
    entries,
    `${assetDirectory}Media_${id}`,
    `.${image.format === "PNG" ? "png" : "jpg"}`
  );
  entries.set(file, image.data.slice());

  const name = ofdElementName(root);
  const group = sourceChild(root, "MultiMedias");
  const declaration =
    `${group ? `<${ofdElementName(group)("MultiMedia")}` : `<ofd:MultiMedia`} ID="${id}" Type="Image" Format="${image.format}">` +
    `<ofd:MediaFile>${file.slice(assetDirectory.length)}</ofd:MediaFile></ofd:MultiMedia>`;
  let edit: SourceEdit;

  if (group) {
    edit = group.selfClosing
      ? { start: group.insertAt, end: group.contentAt, value: `>${declaration}</${group.name}>` }
      : { start: group.closeAt, end: group.closeAt, value: declaration };
  } else {
    const wrapped = `<${name("MultiMedias")}>${declaration}</${name("MultiMedias", false)}>`;
    const before = root.children.find(node => afterMedia.includes(node.localName));
    edit = root.selfClosing
      ? { start: root.insertAt, end: root.contentAt, value: `>${wrapped}</${root.name}>` }
      : {
          start: before?.outerStart ?? root.closeAt,
          end: before?.outerStart ?? root.closeAt,
          value: wrapped
        };
  }

  entries.set(path, new TextEncoder().encode(applySourceEdits(resource.text, [edit])));
  const maximum = sourceChild(common, "MaxUnitID")!;
  documentEdits.push({ start: maximum.contentAt, end: maximum.closeAt, value: String(id) });
  entries.set(
    change.documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(change.documentPath)!.text, documentEdits)
    )
  );
}

/**
 * Removes a document media declaration and its file, unless a drawing or resource of the document still uses it.
 * @param base - Current graph.
 * @param change - Media intent.
 * @param common - Document common data.
 * @param entries - Archive.
 */
function removeMedia(
  base: SourceBase,
  change: OFDSetDocumentMediaChange,
  common: SourceElement,
  entries: Map<string, Uint8Array>
): void {
  const id = Number(change.id);
  if (!Number.isSafeInteger(id) || id <= 0 || String(id) !== change.id) {
    throw new OFDSourceError("Invalid document media.");
  }
  for (const path of sourceChildren(common, "DocumentRes").map(node =>
    resolveSourceLocation(change.documentPath, node.text.trim())
  )) {
    const resource = parseSourceXml(entries.get(path) ?? new Uint8Array(), path);
    const root = resource.root;
    const group = sourceChild(root, "MultiMedias");
    const media =
      group &&
      sourceChildren(group, "MultiMedia").find(
        node => Number(node.attributes.get("ID")?.value) === id
      );

    if (!group || !media) {
      continue;
    }
    if (referenced(entries, change.documentPath, id)) {
      throw new OFDSourceError("Document media is still referenced.");
    }

    const location = sourceChild(media, "MediaFile")?.text.trim();

    if (location) {
      entries.delete(
        resolveSourceLocation(
          resolveSourceLocation(path, `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`),
          location
        )
      );
    }
    // A media list may not be empty (Res.xsd); the last declaration takes its list with it.
    const target = sourceChildren(group, "MultiMedia").length === 1 ? group : media;
    entries.set(
      path,
      new TextEncoder().encode(
        applySourceEdits(resource.text, [
          { start: target.outerStart, end: target.outerEnd, value: "" }
        ])
      )
    );
    return;
  }

  throw new OFDSourceError("Unknown document media.");
}

/**
 * Tells whether any XML entry of the document references a resource ID.
 * @param entries - Archive.
 * @param documentPath - Owning Document entry.
 * @param id - Resource ID.
 * @returns Whether a reference remains.
 */
function referenced(
  entries: ReadonlyMap<string, Uint8Array>,
  documentPath: string,
  id: number
): boolean {
  const directory = documentPath.slice(0, documentPath.lastIndexOf("/") + 1);
  const pattern = new RegExp(
    `\\b(?:${referenceAttributes.join("|")})\\s*=\\s*["']\\s*0*${id}\\s*["']`,
    "u"
  );

  for (const [path, data] of entries) {
    if (
      path.startsWith(directory) &&
      path.endsWith(".xml") &&
      pattern.test(new TextDecoder().decode(data))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Picks an unused entry name.
 * @param entries - Archive.
 * @param stem - Path without suffix.
 * @param suffix - Extension with its dot.
 * @returns The first free `stem`, `stem_2`, … path.
 */
function free(entries: ReadonlyMap<string, Uint8Array>, stem: string, suffix: string): string {
  let path = `${stem}${suffix}`;
  for (let index = 2; entries.has(path); index++) {
    path = `${stem}_${index}${suffix}`;
  }
  return path;
}

/**
 * Checks the file signature against the declared format.
 * @param data - Image bytes.
 * @param format - Declared format.
 * @returns Whether they agree.
 */
function matchesFormat(data: Uint8Array, format: "PNG" | "JPEG"): boolean {
  return format === "PNG"
    ? [0x89, 0x50, 0x4e, 0x47].every((byte, index) => data[index] === byte)
    : data[0] === 0xff && data[1] === 0xd8;
}
