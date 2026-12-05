import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { copyWorkbookDiagramSource, workbookPictureDiagramKind, type WorkbookCellImageAsset, type WorkbookDiagramKind,
  type WorkbookFloatingPicture } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children } from "../opc/xml";
import { drawingMainNamespace } from "./namespaces";
import { chartXmlText } from "./write/text";

const namespaces = {
  flowchart: "https://quirekit.dev/xlsx/drawing/flowchart/1",
  mindMap: "https://quirekit.dev/xlsx/drawing/mind-map/1"
} satisfies Record<WorkbookDiagramKind, string>;

/** @param props - Native picture metadata. @returns The extension that can contain editable diagram data. */
export function pictureDiagramExtension(props: Element) {
  const list = child(props, "extLst");
  if (!list) return;
  for (const element of children(list, "ext")) {
    if (element.namespaceURI !== drawingMainNamespace) continue;
    const uri = element.getAttribute("uri");
    const kind = (Object.keys(namespaces) as WorkbookDiagramKind[]).find(candidate => namespaces[candidate] === uri);
    if (kind) return { kind, element };
  }
}

/** @param kind - Source editor of the recognized extension. @param extension - Recognized drawing extension.
 * @param image - Current bytes of the standard internal preview. @returns Validated source bound to this exact PNG. */
export function readPictureDiagram(kind: WorkbookDiagramKind, extension: Element, image: WorkbookCellImageAsset): string | undefined {
  const diagram = child(extension, kind), source = diagram?.textContent;
  if (image.mimeType !== "image/png" || !diagram || typeof source !== "string" || source.length > 4_000_000
    || !hasKnownAttributes(extension, ["uri"]) || !hasKnownChildren(extension, [kind], namespaces[kind])
    || children(extension).length !== 1 || !hasKnownAttributes(diagram, ["pngSha256"]) || !hasKnownChildren(diagram, [])
    || diagram.getAttribute("pngSha256") !== bytesToHex(sha256(image.bytes()))) return;
  try { return copyWorkbookDiagramSource(kind, source); } catch { return; }
}

/** @param picture - Native picture with optional canonical source. @param png - Native picture part bytes.
 * @returns Nonvisual DrawingML extension for an editable diagram. */
export function writePictureDiagram(picture: WorkbookFloatingPicture, png: Uint8Array): string {
  const kind = workbookPictureDiagramKind(picture);
  if (!kind) return "";
  const uri = namespaces[kind], source = chartXmlText(picture[kind]!);
  return `<a:ext uri="${uri}"><qk:${kind} xmlns:qk="${uri}" pngSha256="${bytesToHex(sha256(png))}">${source}</qk:${kind}></a:ext>`;
}
