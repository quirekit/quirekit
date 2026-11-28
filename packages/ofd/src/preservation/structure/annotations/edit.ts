import { formatOFDBox, formatOFDNumber, formatOFDPath } from "../../../writer/format";
import { OFDSourceError } from "../../error";
import type { SourceBase } from "../../model/types";
import { readSourcePermissions } from "../../permissions/read";
import { applySourceEdits, editSourceAttribute } from "../../xml/edits";
import { ofdChildName, ofdElementName } from "../../xml/names";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceEdit, SourceElement } from "../../xml/types";
import { editableSourceDocument, nextSourceObjectId } from "../documents";
import { readSourceAnnotationIndex, type SourceAnnotationFile } from "./read";
import type {
  OFDAnnotationAppearance,
  OFDAnnotationPath,
  OFDAnnotationText,
  OFDEditAnnotationsChange,
  OFDNewAnnotation
} from "./types";
import { validateNewAnnotation, validateAnnotationUpdate } from "./validate";
import { hasSourceFont } from "../fonts";
import { escapeAnnotationText, freeAnnotationPath } from "./write";

/** Document children that follow `Annotations` in the `Document.xsd` sequence. */
const following = ["CustomTags", "Attachments", "Extensions"];

/**
 * Adds, changes and removes annotations of one document. Page files keep every other annotation byte for byte, a page
 * file left empty leaves the index, and an index and page files are created when the document had none.
 * @param base - Current source graph.
 * @param change - Edit.
 * @param entries - Transaction-owned archive.
 */
export function editSourceAnnotations(
  base: SourceBase,
  change: OFDEditAnnotationsChange,
  entries: Map<string, Uint8Array>
): void {
  const add = change?.add ?? [];
  const update = change?.update ?? [];
  const remove = change?.remove ?? [];

  if (
    !change ||
    !Array.isArray(add) ||
    !Array.isArray(update) ||
    !Array.isArray(remove) ||
    add.length + update.length + remove.length > 10_000
  ) {
    throw new OFDSourceError("Invalid annotation edit.");
  }

  const root = editableSourceDocument(base, change.documentPath);

  if ((add.length || update.length || remove.length) && !readSourcePermissions(base, change.documentPath).annot) {
    throw new OFDSourceError("Document Annot permission does not allow changing annotations.");
  }

  const pages = new Set(
    base.pages.filter(page => page.documentPath === change.documentPath).map(page => page.id)
  );
  // Appearance text may only use fonts the document declares, including one embedded earlier in the same transaction.
  const font = (id: string) => hasSourceFont(base, change.documentPath, undefined, id);

  for (const annotation of add) {
    validateNewAnnotation(annotation, pages, font);
  }

  const index = readSourceAnnotationIndex(base, entries, change.documentPath);
  // Phase 1: find every named annotation and check it may change.
  const located = new Map<string, { file: SourceAnnotationFile; node: SourceElement }>();

  for (const file of index?.files ?? []) {
    for (const node of sourceChildren(file.xml.root, "Annot")) {
      located.set(node.attributes.get("ID")?.value.trim() ?? "", { file, node });
    }
  }

  const named = [...update.map(item => item?.id), ...remove];

  if (new Set(named).size !== named.length) {
    throw new OFDSourceError("An annotation is named more than once.");
  }
  for (const id of named) {
    const found = typeof id === "string" ? located.get(id) : undefined;
    if (!found) {
      throw new OFDSourceError(`Unknown annotation: ${String(id)}`);
    }

    const readOnly = found.node.attributes.get("ReadOnly")?.value.trim();

    if (!change.override && readOnly !== "false" && readOnly !== "0") {
      throw new OFDSourceError(`Annotation ${id} is read-only.`);
    }
  }
  for (const item of update) {
    validateAnnotationUpdate(item, font);
  }
  // Phase 2: IDs start above both the declared maximum and any annotation ID, so damaged indexes cannot cause collisions.
  const existingIds = (index?.files ?? [])
    .flatMap(file => descendants(file.xml.root))
    .map(node => Number(node.attributes.get("ID")?.value))
    .filter(Number.isSafeInteger);
  let next = Math.max(
    nextSourceObjectId(base, change.documentPath),
    ...existingIds.map(id => id + 1)
  );
  const first = next;
  const allocate = () => next++;
  // Phase 3: edits inside existing page files; added annotations go to the end of their page's file.
  const edits = new Map<SourceAnnotationFile, SourceEdit[]>();
  const editsOf = (file: SourceAnnotationFile) =>
    edits.get(file) ?? (edits.set(file, []), edits.get(file)!);

  for (const id of remove) {
    const { file, node } = located.get(id)!;
    editsOf(file).push({ start: node.outerStart, end: node.outerEnd, value: "" });
  }
  for (const item of update) {
    const { file, node } = located.get(item.id)!;
    editsOf(file).push(...updateEdits(node, item, change.override === true, allocate));
  }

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
  const listed: string[] = [];

  for (const pageId of new Set(add.map(item => item.pageId))) {
    const added = add.filter(item => item.pageId === pageId);
    const file = index?.files.find(candidate => candidate.pageId === pageId);

    if (file) {
      const root = file.xml.root;
      const written = added
        .map(item => serializeNew(item, ofdElementName(root), allocate))
        .join("");
      editsOf(file).push(
        root.selfClosing
          ? { start: root.insertAt, end: root.contentAt, value: `>${written}</${root.name}>` }
          : { start: root.closeAt, end: root.closeAt, value: written }
      );
      continue;
    }

    const path = freeAnnotationPath(entries, `${directory}Annots/Page_${pageId}`);
    entries.set(
      path,
      new TextEncoder().encode(
        `<ofd:PageAnnot xmlns:ofd="${ofdNamespace}">${added.map(item => serializeNew(item, ofdChildName, allocate)).join("")}</ofd:PageAnnot>`
      )
    );
    listed.push(
      `<${indexName("Page")} PageID="${pageId}"><${indexName("FileLoc", false)}>/${escapeAnnotationText(path)}</${indexName("FileLoc", false)}></${indexName("Page", false)}>`
    );
  }
  for (const [file, fileEdits] of edits) {
    const removed = new Set(remove.filter(id => located.get(id)!.file === file));
    // A file whose every annotation is removed, with none added, leaves the index.
    if (
      sourceChildren(file.xml.root, "Annot").every(node =>
        removed.has(node.attributes.get("ID")?.value.trim() ?? "")
      ) &&
      !add.some(item => item.pageId === file.pageId)
    ) {
      indexEdits.push({ start: file.entry.outerStart, end: file.entry.outerEnd, value: "" });
      entries.delete(file.path);
      continue;
    }
    entries.set(file.path, new TextEncoder().encode(applySourceEdits(file.xml.text, fileEdits)));
  }
  if (listed.length) {
    indexEdits.push(
      indexXml.root.selfClosing
        ? {
            start: indexXml.root.insertAt,
            end: indexXml.root.contentAt,
            value: `>${listed.join("")}</${indexXml.root.name}>`
          }
        : { start: indexXml.root.closeAt, end: indexXml.root.closeAt, value: listed.join("") }
    );
  }
  if (indexEdits.length || (!index && listed.length)) {
    entries.set(indexPath, new TextEncoder().encode(applySourceEdits(indexXml.text, indexEdits)));
  }
  // Phase 4: the Document references a new index and declares the highest new ID.
  const documentEdits: SourceEdit[] = [];

  if (!index && listed.length) {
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
 * Edits one annotation in place: attributes and the remark, parameters and appearance it changes; everything else,
 * including unknown attributes and children, keeps its source text.
 * @param node - `Annot` element.
 * @param update - Change.
 * @param release - Whether a read-only mark is lifted.
 * @param allocate - Allocates IDs for a new appearance.
 * @returns Edits in the page file.
 */
function updateEdits(
  node: SourceElement,
  update: NonNullable<OFDEditAnnotationsChange["update"]>[number],
  release: boolean,
  allocate: () => number
): SourceEdit[] {
  const edits: SourceEdit[] = [];
  const tag = ofdElementName(node);

  if (update.lastModDate !== undefined) {
    editSourceAttribute(node, "LastModDate", update.lastModDate, edits);
  }
  if (update.visible !== undefined) {
    editSourceAttribute(node, "Visible", String(update.visible), edits);
  }
  if (update.print !== undefined) {
    editSourceAttribute(node, "Print", String(update.print), edits);
  }
  if (release) {
    editSourceAttribute(node, "ReadOnly", "false", edits);
  }

  const remark = sourceChild(node, "Remark");
  const parameters = sourceChild(node, "Parameters");
  const appearance = sourceChild(node, "Appearance");
  // Children keep the standard order Remark, Parameters, Appearance; a new one goes before the next present sibling.
  const before = (...siblings: (SourceElement | undefined)[]) =>
    siblings.find(Boolean)?.outerStart ?? node.closeAt;

  if (update.remark !== undefined) {
    const value =
      update.remark === null
        ? ""
        : `<${tag("Remark")}>${escapeAnnotationText(update.remark)}</${tag("Remark", false)}>`;
    if (remark) {
      edits.push({ start: remark.outerStart, end: remark.outerEnd, value });
    } else if (value) {
      edits.push({
        start: before(parameters, appearance),
        end: before(parameters, appearance),
        value
      });
    }
  }
  if (update.parameters !== undefined) {
    const value = update.parameters === null ? "" : serializeParameters(update.parameters, tag);
    if (parameters) {
      edits.push({ start: parameters.outerStart, end: parameters.outerEnd, value });
    } else if (value) {
      edits.push({ start: before(appearance), end: before(appearance), value });
    }
  }
  if (update.appearance) {
    const value = serializeAppearance(update.appearance, tag, allocate);
    if (appearance) {
      edits.push({ start: appearance.outerStart, end: appearance.outerEnd, value });
    } else {
      edits.push({ start: node.closeAt, end: node.closeAt, value });
    }
  }
  return mergeInsertions(edits);
}

/**
 * Joins insertions at the start of a replaced range into that replacement, since edits sharing a start would otherwise
 * be applied in an undefined order.
 * @param edits - Edits of one element.
 * @returns Edits with distinct starts.
 */
function mergeInsertions(edits: readonly SourceEdit[]): SourceEdit[] {
  // Insertions keep the order they were made in; a replacement starting at the same place follows them.
  const starts = [...new Set(edits.map(edit => edit.start))];
  return starts.map(start => {
    const at = edits.filter(edit => edit.start === start);
    const replacement = at.find(edit => edit.end > edit.start);
    const inserted = at
      .filter(edit => edit.end === edit.start)
      .map(edit => edit.value)
      .join("");
    return { start, end: replacement?.end ?? start, value: inserted + (replacement?.value ?? "") };
  });
}

/**
 * @param annotation - Validated new annotation.
 * @param name - Names elements in the file it goes into.
 * @param allocate - Allocates IDs.
 * @returns Complete `Annot` XML.
 */
function serializeNew(
  annotation: OFDNewAnnotation,
  name: (local: string, opening?: boolean) => string,
  allocate: () => number
): string {
  const tag = ofdChildName;
  return (
    `<${name("Annot")} ID="${allocate()}" Type="${annotation.type}" Creator="${escapeAnnotationText(annotation.creator)}" LastModDate="${annotation.lastModDate}"` +
    (annotation.subtype !== undefined
      ? ` Subtype="${escapeAnnotationText(annotation.subtype)}"`
      : "") +
    ` Visible="${annotation.visible ?? true}" Print="${annotation.print ?? true}" ReadOnly="false">` +
    (annotation.remark !== undefined
      ? `<${tag("Remark")}>${escapeAnnotationText(annotation.remark)}</${tag("Remark")}>`
      : "") +
    (annotation.parameters && Object.keys(annotation.parameters).length
      ? serializeParameters(annotation.parameters, tag)
      : "") +
    serializeAppearance(annotation.appearance, tag, allocate) +
    `</${name("Annot", false)}>`
  );
}

/**
 * @param parameters - Named values.
 * @param tag - Names child elements.
 * @returns `Parameters` XML in key order.
 */
function serializeParameters(
  parameters: Readonly<Record<string, string>>,
  tag: (local: string, opening?: boolean) => string
): string {
  const entries = Object.entries(parameters).sort(([a], [b]) => a.localeCompare(b));
  return `<${tag("Parameters")}>${entries.map(([key, value]) => `<${tag("Parameter")} Name="${escapeAnnotationText(key)}">${escapeAnnotationText(value)}</${tag("Parameter", false)}>`).join("")}</${tag("Parameters", false)}>`;
}

/**
 * @param appearance - Validated appearance.
 * @param tag - Names child elements.
 * @param allocate - Allocates path IDs.
 * @returns `Appearance` XML with one `PathObject` per path.
 */
function serializeAppearance(
  appearance: OFDAnnotationAppearance,
  tag: (local: string, opening?: boolean) => string,
  allocate: () => number
): string {
  const paths = appearance.paths.map(path => serializePath(path, tag, allocate)).join("");
  const texts = (appearance.texts ?? []).map(text => serializeText(text, tag, allocate)).join("");
  return `<${tag("Appearance")} Boundary="${formatOFDBox(appearance.boundary)}">${paths}${texts}</${tag("Appearance", false)}>`;
}

/**
 * @param text - Validated text.
 * @param tag - Names elements.
 * @param allocate - Allocates its ID.
 * @returns `TextObject` XML.
 */
function serializeText(
  text: OFDAnnotationText,
  tag: (local: string, opening?: boolean) => string,
  allocate: () => number
): string {
  const codes = text.codes
    .map(
      code =>
        `<${tag("TextCode")} X="${formatOFDNumber(code.x)}" Y="${formatOFDNumber(code.y)}"` +
        (code.deltaX?.length ? ` DeltaX="${code.deltaX.map(formatOFDNumber).join(" ")}"` : "") +
        `>${escapeAnnotationText(code.text)}</${tag("TextCode", false)}>`
    )
    .join("");
  return (
    `<${tag("TextObject")} ID="${allocate()}" Boundary="${formatOFDBox(text.boundary)}" Font="${text.font}" Size="${formatOFDNumber(text.size)}">` +
    `<${tag("FillColor")} Value="${text.fill.color.join(" ")}"${text.fill.alpha === 255 ? "" : ` Alpha="${text.fill.alpha}"`}/>${codes}</${tag("TextObject", false)}>`
  );
}

/**
 * @param path - Validated path.
 * @param tag - Names elements.
 * @param allocate - Allocates its ID.
 * @returns `PathObject` XML.
 */
function serializePath(
  path: OFDAnnotationPath,
  tag: (local: string, opening?: boolean) => string,
  allocate: () => number
): string {
  const color = (name: string, value: { color: readonly number[]; alpha: number }) =>
    `<${tag(name)} Value="${value.color.join(" ")}"${value.alpha === 255 ? "" : ` Alpha="${value.alpha}"`}/>`;
  return (
    `<${tag("PathObject")} ID="${allocate()}" Boundary="${formatOFDBox(path.boundary)}"` +
    (path.stroke ? ` LineWidth="${formatOFDNumber(path.stroke.width)}"` : "") +
    (path.round ? ` Cap="Round" Join="Round"` : "") +
    ` Stroke="${!!path.stroke}" Fill="${!!path.fill}">` +
    (path.fill ? color("FillColor", path.fill) : "") +
    (path.stroke ? color("StrokeColor", path.stroke) : "") +
    `<${tag("AbbreviatedData")}>${formatOFDPath(path.commands)}</${tag("AbbreviatedData", false)}></${tag("PathObject", false)}>`
  );
}

/**
 * @param node - Element.
 * @returns The element and every descendant.
 */
function descendants(node: SourceElement): SourceElement[] {
  return [node, ...node.children.flatMap(descendants)];
}
