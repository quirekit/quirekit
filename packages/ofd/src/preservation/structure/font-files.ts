import { OFDDocument } from "../../document/document";
import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { decodeSourceText } from "../text/codec";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { editableSourceDocument } from "./documents";
import type {
  OFDDocumentFontFile,
  OFDFontUsage,
  OFDReplaceFontFileChange
} from "./font-file-types";

/** Resource files the editor writes for fonts it embeds, as `embed-font` names them. */
const editorFont = /(^|\/)EditorFont-\d+-\d+\.xml$/u;

/**
 * Lists the fonts of a Document that have an embedded file, with the package entry holding it.
 * @param base - Source graph.
 * @param documentPath - Document entry.
 * @returns Fonts in resource order; `editor` marks those the editor embedded in their own resource file.
 */
export function readSourceFontFiles(base: SourceBase, documentPath: string): OFDDocumentFontFile[] {
  return readSourceFonts(base, documentPath).filter(
    (font): font is OFDDocumentFontFile => font.path !== undefined
  );
}

/**
 * Lists every font a Document declares in its shared resources, embedded or named only.
 * @param base - Source graph.
 * @param documentPath - Document entry.
 * @returns Fonts in resource order; `path` is the package entry of an embedded file, absent for a font named only.
 */
export function readSourceFonts(
  base: SourceBase,
  documentPath: string
): (Omit<OFDDocumentFontFile, "path"> & { readonly path?: string })[] {
  const document = base.xml.get(documentPath)?.root;
  const common = document && sourceChild(document, "CommonData");

  if (!common) {
    throw new OFDSourceError(`Unknown OFD document: ${documentPath}`);
  }

  const result: (Omit<OFDDocumentFontFile, "path"> & { readonly path?: string })[] = [];

  for (const node of ["PublicRes", "DocumentRes"].flatMap(name => sourceChildren(common, name))) {
    const path = fontLocation(documentPath, node.text.trim());
    const bytes = path === undefined ? undefined : base.entries.get(path);
    if (path === undefined || !bytes) continue;
    let root: SourceElement;
    try { root = parseSourceXml(bytes, path).root; }
    catch { continue; }
    // A damaged optional resource or outside location must not make the other font declarations inaccessible.
    const owner = fontLocation(path, `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`);
    for (const font of sourceChildren(root, "Fonts").flatMap(fonts => sourceChildren(fonts, "Font"))) {
      const id = font.attributes.get("ID")?.value, file = sourceChild(font, "FontFile")?.text.trim();
      if (!id) continue;
      const embedded = owner && file ? fontLocation(owner, file) : undefined;
      result.push(Object.freeze({ id, name: font.attributes.get("FontName")?.value ?? "", ...(embedded ? { path: embedded } : {}), editor: editorFont.test(path) }));
    }
  }
  return result;
}

/** @param owner - XML part declaring the resource. @param location - Relative or absolute ST_Loc value.
 * @returns Safe package path when the resource can be resolved within the original.
 */
function fontLocation(owner: string, location: string): string | undefined {
  try { return resolveSourceLocation(owner, location); }
  catch { return undefined; }
}

/**
 * Collects the characters and glyph IDs each font draws in a Document: text objects of its pages, templates and
 * annotation appearances, as written in the package.
 * @param base - Source graph whose entries hold every edit.
 * @param documentPath - Document entry.
 * @returns Usage by font resource ID.
 */
export function readSourceFontUsage(
  base: SourceBase,
  documentPath: string
): Map<string, OFDFontUsage> {
  const usage = new Map<string, { codePoints: Set<number>; glyphIds: Set<number> }>();
  const directory = documentPath.slice(0, documentPath.lastIndexOf("/") + 1);
  const visit = (node: SourceElement) => {
    if (node.namespace === ofdNamespace && node.localName === "TextObject") {
      const font = node.attributes.get("Font")?.value;
      if (font) {
        const used = usage.get(font) ?? {
          codePoints: new Set<number>(),
          glyphIds: new Set<number>()
        };

        for (const code of sourceChildren(node, "TextCode")) {
          for (const character of decodeSourceText(code.text)) {
            used.codePoints.add(character.codePointAt(0)!);
          }
        }
        for (const mapping of sourceChildren(node, "CGTransform")) {
          for (const id of sourceChild(mapping, "Glyphs")?.text.trim().split(/\s+/u) ?? []) {
            if (/^\d+$/u.test(id)) {
              used.glyphIds.add(Number(id));
            }
          }
        }

        usage.set(font, used);
      }
    }
    for (const child of node.children) {
      visit(child);
    }
  };

  for (const [path, bytes] of base.entries) {
    if (!path.startsWith(directory) || !path.endsWith(".xml")) {
      continue;
    }
    try {
      visit(parseSourceXml(bytes, path).root);
    } catch {
      /* Entries that are not OFD XML draw nothing. */
    }
  }
  return usage;
}

/**
 * Replaces the file of a font the Document embeds, such as with a subset of it; the resource keeps its ID and name.
 * @param base - Source graph.
 * @param change - Font and new bytes.
 * @param entries - Transaction-owned archive map.
 */
export function replaceSourceFontFile(
  base: SourceBase,
  change: OFDReplaceFontFileChange,
  entries: Map<string, Uint8Array>
): void {
  editableSourceDocument(base, change.documentPath);
  const font = readSourceFontFiles(base, change.documentPath).find(item => item.id === change.id);

  if (!font || !base.entries.has(font.path)) {
    throw new OFDSourceError("Unknown embedded font.");
  }
  if (
    !(change.data instanceof Uint8Array) ||
    !change.data.length ||
    change.data.length > 32 * 1024 * 1024
  ) {
    throw new OFDSourceError("Invalid font file.");
  }
  // Reuses the writer's check that the bytes are a standalone TrueType or OpenType face.
  OFDDocument.create().embedFont(change.data, { fontName: font.name || "Font" });
  entries.set(font.path, change.data.slice());
}
