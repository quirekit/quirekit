import { createArchiveTargetIndex } from "./targets";
import { inspectGuidance } from "./guidance/inspect";
import { isOFDArchiveTextAttachment } from "../../conformance/attachments/text";
import type { SourceBase } from "../model/types";
import { readSourceFonts, readSourceFontUsage } from "../structure/font-files";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { readArchiveGraphics } from "./graphics";
import { readArchivePageAreas } from "./page-areas";
import { inspectArchiveRaster } from "./raster/inspect";
import type { ArchiveRasterEvidence } from "./raster/types";
import { inspectArchiveParts } from "./references";
import type { ArchiveFinding, ArchiveGraphics, ArchiveReachability, ArchiveReference } from "./types";

/** What the archive rules read from a package, gathered in one pass over its XML. */
export interface ArchiveFacts {
  readonly declared: boolean; docBodies: number; readonly versions: string[]; readonly encryption: string[];
  readonly permissions: string[]; readonly preferences: string[]; readonly extensions: string[]; readonly signatures: string[];
  /** Actions by where they hang and what they do. */
  readonly actions: { readonly scope: "document" | "page" | "object" | "outline" | "annotation"; readonly kind: string; readonly path: string;
    readonly bookmark?: string; readonly pageId?: string }[];
  /** Recognized frozen destinations that cannot be resolved in the received document. */
  readonly invalidLinks: ArchiveFinding[];
  /** Attachment declarations with evidence from the exact referenced file. */
  readonly attachments: { readonly name: string; readonly format: string; readonly path: string; readonly text: boolean }[];
  readonly bookmarks: Set<string>; readonly pageIds: Set<string>;
  /** Evidence about complete page settings and the document default. */
  readonly pageAreas: ReturnType<typeof readArchivePageAreas>;
  readonly duplicateLayers: ArchiveFinding[]; readonly nestedBlocks: ArchiveFinding[]; readonly deepBlocks: ArchiveFinding[];
  readonly colorSpaces: ArchiveFinding[];
  /** Raster evidence is recorded on media that could hold an image. */
  readonly media: { readonly path: string; readonly type: string; readonly raster?: ArchiveRasterEvidence }[];
  readonly fonts: { readonly documentPath: string; readonly id: string; readonly name: string; readonly used: boolean; readonly file?: Uint8Array; readonly path?: string }[];
  readonly annotations: { readonly path: string; readonly id: string; readonly fixed: boolean; readonly blocks: boolean }[];
  /** Every package file the parts name. */
  readonly references: readonly ArchiveReference[];
  /** Package members connected by known standard references. */
  readonly reachability: ArchiveReachability;
  /** Evidence about clips, text and image interpolation on connected parts. */
  readonly graphics: ArchiveGraphics;
  /** Receiver-side guidance including resource ownership. */
  readonly guidance: ReturnType<typeof inspectGuidance>;
}

/** Action kinds GB/T 33190-2016 table 51 defines. */
const actionKinds = ["Goto", "URI", "GotoA", "Sound", "Movie"];

/**
 * Gathers the facts the GB/T 42133 rules decide on, from the package as it would be saved.
 * @param base - Source graph with every edit applied. @returns Facts.
 */
export function readArchiveFacts(base: SourceBase): ArchiveFacts {
  const { parts, references, reachability } = inspectArchiveParts(base);
  const facts: ArchiveFacts = { guidance: [], declared: base.documentType === "OFD-A", docBodies: 0, versions: [], encryption: [], permissions: [], preferences: [],
    extensions: [], signatures: [], actions: [], invalidLinks: [], attachments: [], bookmarks: new Set(), pageIds: new Set(base.pages.map(page => page.id)), pageAreas: readArchivePageAreas(base),
    duplicateLayers: [], nestedBlocks: [], deepBlocks: [], colorSpaces: [], media: [], fonts: [], annotations: [], references, reachability,
    graphics: readArchiveGraphics(parts, reachability.structural) };
  const owner = base.documents.size === 1 ? base.documents.keys().next().value : undefined;
  const targets = owner && createArchiveTargetIndex(base.xml.get(owner)!.root, base.pages);
  const pagePaths = new Set(base.pages.map(page => page.path));
  for (const [path, part] of parts) {
    const root = part.root;
    if (!root) continue;
    switch (root.localName) {
      case "OFD":
        if (path !== "OFD.xml") break;
        // Cover is a package image reference outside the MultiMedia resource tree.
        for (const reference of part.references.filter(item => item.kind === "封面图像")) {
          const bytes = reference.target ? base.entries.get(reference.target) : undefined;
          facts.media.push({ path: reference.target ?? path, type: "Image", raster: inspectArchiveRaster(bytes) });
        }
        for (const body of sourceChildren(root, "DocBody")) {
          facts.docBodies++;
          if (sourceChild(body, "Versions")) facts.versions.push(path);
          if (sourceChild(body, "Signatures")) facts.signatures.push(path);
        }
        break;
      case "Document": readDocument(root, path, facts); break;
      case "Page": readPage(root, path, pagePaths.has(path), facts); break;
      case "Res": readResources(root, path, base, part.references, facts); break;
      case "PageAnnot":
        for (const annot of sourceChildren(root, "Annot")) {
          const fixed = ["ReadOnly", "NoZoom", "NoRotate"].every(name => ["true", "1"].includes(annot.attributes.get(name)?.value ?? ""));
          const appearance = sourceChild(annot, "Appearance");
          facts.annotations.push({ path, id: annot.attributes.get("ID")?.value ?? "", fixed, blocks: !!appearance && sourceChildren(appearance, "PageBlock").length > 0 });
          if (targets && reachability.structural.has(path) && !targets.validLink(annot)) {
            facts.invalidLinks.push({ path, note: "链接注释 " + (annot.attributes.get("ID")?.value ?? "") + " 目标无效" });
          }
          readActions(annot, path, "annotation", facts);
        }
        break;
      case "Attachments": {
        const files = new Map(part.references.map(ref => [ref.location.trim(), ref.target]));
        for (const attachment of sourceChildren(root, "Attachment")) {
          const file = files.get(sourceChild(attachment, "FileLoc")?.text.trim() ?? "");
          const data = file && base.entries.get(file), format = attachment.attributes.get("Format")?.value ?? "";
          facts.attachments.push({ path, name: attachment.attributes.get("Name")?.value ?? "", format,
            text: !!data && isOFDArchiveTextAttachment(format, data) });
        }
        break;
      }
      case "Extensions": if (root.children.some(child => child.namespace === ofdNamespace)) facts.extensions.push(path); break;
      case "DocEntries": if (path === "OFDEntries.xml" && sourceChild(root, "SignedValueLoc")) facts.signatures.push(path); break;
      case "Encryptions": facts.encryption.push(path); break;
    }
  }
  // Fonts: every declared font, whether text uses it, and its file for the table check.
  for (const documentPath of base.documents.keys()) {
    const usage = readSourceFontUsage(base, documentPath);
    for (const font of readSourceFonts(base, documentPath)) {
      const file = font.path ? base.entries.get(font.path) : undefined;
      facts.fonts.push({ documentPath, id: font.id, name: font.name, used: usage.has(font.id), ...file ? { file } : {}, ...font.path ? { path: font.path } : {} });
    }
  }
  facts.guidance.push(...inspectGuidance(base, parts, facts));
  return facts;
}

/** @param root - Document root. @param path - Its entry. @param facts - Facts gathered so far. */
function readDocument(root: SourceElement, path: string, facts: ArchiveFacts): void {
  if (sourceChild(root, "Permissions")) facts.permissions.push(path);
  if (sourceChild(root, "VPreferences")) facts.preferences.push(path);
  if (sourceChild(root, "Extensions")) facts.extensions.push(path);
  const actions = sourceChild(root, "Actions");
  if (actions) readActions(root, path, "document", facts);
  for (const bookmark of sourceChildren(sourceChild(root, "Bookmarks") ?? root, "Bookmark")) facts.bookmarks.add(bookmark.attributes.get("Name")?.value ?? "");
  const walk = (node: SourceElement) => { for (const element of sourceChildren(node, "OutlineElem")) { readActions(element, path, "outline", facts); walk(element); } };
  const outlines = sourceChild(root, "Outlines");
  if (outlines) walk(outlines);
}

/** @param root - Page or template root. @param path - Its entry. @param page - Whether it is a page rather than a template. @param facts - Facts. */
function readPage(root: SourceElement, path: string, page: boolean, facts: ArchiveFacts): void {
  if (page) readActions(root, path, "page", facts);
  const content = sourceChild(root, "Content");
  const ids = new Set<string>();
  for (const layer of content ? sourceChildren(content, "Layer") : []) {
    const id = layer.attributes.get("ID")?.value;
    if (id && ids.has(id)) facts.duplicateLayers.push({ path, note: `图层 ${id}` });
    if (id) ids.add(id);
    visit(layer, 0);
  }
  /** @param group - Layer or page block. @param depth - Page block nesting so far. */
  function visit(group: SourceElement, depth: number): void {
    for (const node of group.children) {
      if (node.namespace !== ofdNamespace) continue;
      if (node.localName === "PageBlock") {
        if (depth > 0) facts.nestedBlocks.push({ path, note: `页块 ${node.attributes.get("ID")?.value ?? ""} 位于第 ${depth + 1} 层` });
        if (depth + 1 > 3) facts.deepBlocks.push({ path, note: `页块 ${node.attributes.get("ID")?.value ?? ""} 嵌套 ${depth + 1} 层` });
        visit(node, depth + 1);
      } else readActions(node, path, "object", facts);
    }
  }
}

/** @param root - Resource file root. @param path - Its entry. @param base - Source graph.
 * @param references - Resolved file references from this part. @param facts - Facts.
 */
function readResources(root: SourceElement, path: string, base: SourceBase, references: readonly ArchiveReference[], facts: ArchiveFacts): void {
  for (const space of sourceChildren(sourceChild(root, "ColorSpaces") ?? root, "ColorSpace")) {
    const type = space.attributes.get("Type")?.value ?? "";
    if (!["Gray", "GRAY", "RGB", "CMYK"].includes(type)) facts.colorSpaces.push({ path, note: `颜色空间 ${space.attributes.get("ID")?.value ?? ""}：${type || "未声明类型"}` });
  }
  const mediaPaths = new Map(references.filter(reference => reference.kind === "多媒体").map(reference => [reference.location, reference.target]));
  for (const media of sourceChildren(sourceChild(root, "MultiMedias") ?? root, "MultiMedia")) {
    const file = sourceChild(media, "MediaFile")?.text.trim(), entry = file ? mediaPaths.get(file) : undefined;
    const type = media.attributes.get("Type")?.value.trim() ?? "";
    const raster = /^(audio|video)$/iu.test(type) ? undefined : inspectArchiveRaster(entry ? base.entries.get(entry) : undefined);
    facts.media.push({ path: entry ?? path, type, ...(raster ? { raster } : {}) });
  }
}

/**
 * @param holder - Element whose `Actions` child is read. @param path - Its entry. @param scope - Where the actions hang.
 * @param facts - Facts.
 */
function readActions(holder: SourceElement, path: string, scope: ArchiveFacts["actions"][number]["scope"], facts: ArchiveFacts): void {
  for (const action of sourceChildren(sourceChild(holder, "Actions") ?? { children: [] } as unknown as SourceElement, "Action")) {
    const kind = action.children.find(child => child.namespace === ofdNamespace && actionKinds.includes(child.localName));
    if (!kind) continue;
    const goto = kind.localName === "Goto" ? kind : undefined, bookmark = goto && sourceChild(goto, "Bookmark")?.attributes.get("Name")?.value;
    const pageId = goto && sourceChild(goto, "Dest")?.attributes.get("PageID")?.value;
    facts.actions.push({ scope, kind: kind.localName, path, ...bookmark ? { bookmark } : {}, ...pageId ? { pageId } : {} });
  }
}
