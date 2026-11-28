import { OFDDocument } from "../../document/document";
import { ofdXmlElement, renderOFDXmlDocument } from "../../xml";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import { resolveSourceLocation } from "../archive";
import { editableSourceDocument, nextSourceObjectId } from "./documents";
import type { OFDEmbedFontChange } from "./types";

/**
 * Adds a document font through a separate native resource file without changing existing resources.
 * @param base - Current immutable archive graph.
 * @param change - Complete new font resource.
 * @param entries - Private transaction-owned archive entries.
 */
export function embedSourceFont(
  base: SourceBase,
  change: OFDEmbedFontChange,
  entries: Map<string, Uint8Array>
): void {
  const document = editableSourceDocument(base, change.documentPath);
  const id = Number(change.id);

  if (
    !Number.isSafeInteger(id) ||
    id < nextSourceObjectId(base, change.documentPath) ||
    String(id) !== change.id ||
    typeof change.name !== "string" ||
    !change.name.trim() ||
    change.name.length > 512 ||
    !(change.data instanceof Uint8Array) ||
    change.data.length > 32 * 1024 * 1024
  ) {
    throw new OFDSourceError("Invalid embedded font resource.");
  }

  const font = OFDDocument.create().embedFont(change.data, { fontName: change.name });
  const common = sourceChild(document, "CommonData")!;
  const maximum = sourceChild(common, "MaxUnitID")!;
  const directory = change.documentPath.slice(0, change.documentPath.lastIndexOf("/") + 1);
  let suffix = 0;
  let stem: string;

  do {
    stem = `EditorFont-${id}-${suffix++}`;
  } while (entries.has(`${directory}${stem}.xml`) || entries.has(`${directory}Res/${stem}.otf`));

  const resource = ofdXmlElement("ofd:Res", { "xmlns:ofd": ofdNamespace, BaseLoc: "Res" }, [
    ofdXmlElement("ofd:Fonts", {}, [
      ofdXmlElement("ofd:Font", { ID: id, FontName: change.name }, [
        ofdXmlElement("ofd:FontFile", {}, [`${stem}.otf`])
      ])
    ])
  ]);
  entries.set(`${directory}Res/${stem}.otf`, font.data!.slice());
  entries.set(`${directory}${stem}.xml`, new TextEncoder().encode(renderOFDXmlDocument(resource)));
  const link = renderOFDXmlDocument(
    ofdXmlElement("ofd:DocumentRes", { "xmlns:ofd": ofdNamespace }, [`${stem}.xml`])
  ).replace(/^<\?xml[^>]*>\s*/u, "");
  const following = common.children.find(
    node =>
      node.namespace === ofdNamespace && ["TemplatePage", "DefaultCS"].includes(node.localName)
  );
  const position = following?.outerStart ?? common.closeAt;
  const text = applySourceEdits(base.xml.get(change.documentPath)!.text, [
    { start: position, end: position, value: link },
    { start: maximum.contentAt, end: maximum.closeAt, value: change.id }
  ]);
  entries.set(change.documentPath, new TextEncoder().encode(text));
}

/**
 * Validates a changed font reference in its actual document and page resource context.
 * @param base - Current immutable source graph.
 * @param documentPath - Owning Document entry.
 * @param pagePath - Physical page entry, or undefined for document-wide resources only.
 * @param id - Requested native font ID.
 * @returns Whether an existing font declaration is visible to this page.
 */
export function hasSourceFont(
  base: SourceBase,
  documentPath: string,
  pagePath: string | undefined,
  id: string
): boolean {
  const document = base.xml.get(documentPath)?.root;
  const page = pagePath ? base.xml.get(pagePath)?.root : undefined;

  if (!document || (pagePath && !page)) {
    return false;
  }

  const common = sourceChild(document, "CommonData");

  if (!common) {
    return false;
  }

  const references = [
    ...["PublicRes", "DocumentRes"].flatMap(name =>
      sourceChildren(common, name).map(node =>
        resolveSourceLocation(documentPath, node.text.trim())
      )
    ),
    ...(page && pagePath
      ? sourceChildren(page, "PageRes").map(node =>
          resolveSourceLocation(pagePath, node.text.trim())
        )
      : [])
  ];
  return references.some(path => {
    const bytes = base.entries.get(path);
    if (!bytes) {
      throw new OFDSourceError("Font resource entry is missing.");
    }

    const root = parseSourceXml(bytes, path).root;
    return sourceChildren(root, "Fonts").some(fonts =>
      sourceChildren(fonts, "Font").some(font => font.attributes.get("ID")?.value === id)
    );
  });
}
