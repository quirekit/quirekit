import { OFDDocument } from "../../document/document";
import { ofdXmlElement, renderOFDXmlDocument } from "../../xml";
import { formatOFDBox, formatOFDMatrix } from "../../writer/format";
import { OFDSourceError } from "../error";
import { copySourceMatrix } from "../model/matrix";
import { serializeSourceTextActions } from "./actions/serialize";
import { copySourceBoundary } from "../model/boundary";
import type { SourceBase } from "../model/types";
import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, sourceChild } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import { editableSourceDocument, nextSourceObjectId } from "./documents";
import { sourcePageResInsertAt } from "../page/resources";
import type { OFDInsertGridChange, OFDInsertImageChange } from "./types";
import { writeSourceGraphicPlan, writeSourceMaxUnitId } from "./graphic-plan";
import { planSourceSharedImageInsertion } from "./insertions/shared-image";
import { planSourceGridInsertion } from "./insertions/grid";

export { planSourceSharedImageInsertion } from "./insertions/shared-image";

export { planSourceGridInsertion } from "./insertions/grid";

/**
 * Inserts a validated native image or fixed grid into a private archive.
 * @param base - Current source graph.
 * @param change - Typed content intent.
 * @param entries - Transaction-owned entries.
 */
export function insertSourceGraphic(
  base: SourceBase,
  change: OFDInsertImageChange | OFDInsertGridChange,
  entries: Map<string, Uint8Array>
): void {
  if (change.type === "insert-grid") {
    const anchor = base.objects.get(change.anchorKey);
    if (!anchor) {
      throw new OFDSourceError("Insertion requires an editable page drawing parent.");
    }

    writeSourceGraphicPlan(
      base,
      planSourceGridInsertion(base, change, nextSourceObjectId(base, anchor.object.documentPath)),
      entries
    );
    return;
  }

  const anchor = change.anchorKey === undefined ? undefined : base.objects.get(change.anchorKey);

  if (change.resourceId !== undefined) {
    const documentPath =
      anchor?.object.documentPath ??
      base.pages.find(page => page.path === change.pagePath)?.documentPath;
    if (!documentPath) {
      throw new OFDSourceError("Insertion requires an editable page drawing parent.");
    }

    writeSourceGraphicPlan(
      base,
      planSourceSharedImageInsertion(base, change, nextSourceObjectId(base, documentPath)),
      entries
    );
    return;
  }
  if (
    !anchor ||
    !anchor.object.transformable ||
    !anchor.element.parent ||
    !["Layer", "PageBlock"].includes(anchor.element.parent.localName)
  ) {
    throw new OFDSourceError("Insertion requires an editable page drawing parent.");
  }

  const document = editableSourceDocument(base, anchor.object.documentPath);
  const id = Number(change.id);
  const first = nextSourceObjectId(base, anchor.object.documentPath);

  if (
    !Number.isSafeInteger(id) ||
    id < first ||
    String(id) !== change.id ||
    !Number.isSafeInteger(id + 1)
  ) {
    throw new OFDSourceError("Insertion requires a new numeric object ID.");
  }

  const boundary = copySourceBoundary(change.boundary);

  if (boundary.width <= 0 || boundary.height <= 0) {
    throw new OFDSourceError("Inserted content requires positive bounds.");
  }

  const page = base.xml.get(anchor.object.pagePath)!;
  const edits: SourceEdit[] = [];

  if (!(change.data instanceof Uint8Array) || change.data.length > 20 * 1024 * 1024) {
    throw new OFDSourceError("Image exceeds the 20 MiB insertion limit.");
  }

  const image = OFDDocument.create().embedImage(change.data);
  const directory = anchor.object.pagePath.slice(0, anchor.object.pagePath.lastIndexOf("/") + 1);
  let suffix = 0;
  let stem: string;

  do {
    stem = `InsertedImage-${id}-${suffix++}`;
  } while (
    entries.has(`${directory}${stem}.xml`) ||
    entries.has(`${directory}Res/${stem}.${image.format.toLowerCase()}`)
  );

  const filename = `${stem}.${image.format.toLowerCase()}`;
  const resource = ofdXmlElement("ofd:Res", { "xmlns:ofd": ofdNamespace, BaseLoc: "Res" }, [
    ofdXmlElement("ofd:MultiMedias", {}, [
      ofdXmlElement("ofd:MultiMedia", { ID: id + 1, Type: "Image", Format: image.format }, [
        ofdXmlElement("ofd:MediaFile", {}, [filename])
      ])
    ])
  ]);
  entries.set(`${directory}Res/${filename}`, image.data.slice());
  entries.set(`${directory}${stem}.xml`, new TextEncoder().encode(renderOFDXmlDocument(resource)));

  if (!sourceChild(page.root, "Content")) {
    throw new OFDSourceError("Target page requires native content.");
  }

  const at = sourcePageResInsertAt(page.root);
  edits.push({
    start: at,
    end: at,
    value: renderOFDXmlDocument(
      ofdXmlElement("ofd:PageRes", { "xmlns:ofd": ofdNamespace }, [`${stem}.xml`])
    ).replace(/^<\?xml[^>]*>\s*/u, "")
  });
  const xml = renderOFDXmlDocument(
    ofdXmlElement("ofd:ImageObject", {
      "xmlns:ofd": ofdNamespace,
      ID: id,
      Boundary: formatOFDBox(boundary),
      ResourceID: id + 1,
      CTM: formatOFDMatrix(
        copySourceMatrix(change.ctm ?? [boundary.width, 0, 0, boundary.height, 0, 0])
      )
    })
  ).replace(/\/>\s*$/u, ending => {
    const actions = serializeSourceTextActions(change.actions, "ofd:");
    return actions ? `>${actions}</ofd:ImageObject>` : ending;
  });
  // Original source intervals preserve neighbouring drawings while each inserted node declares its namespace.
  edits.push({
    start: anchor.element.outerEnd,
    end: anchor.element.outerEnd,
    value: xml.replace(/^<\?xml[^>]*>\s*/u, "")
  });
  entries.set(anchor.object.pagePath, new TextEncoder().encode(applySourceEdits(page.text, edits)));
  writeSourceMaxUnitId(base, anchor.object.documentPath, id + 1, entries);
}
