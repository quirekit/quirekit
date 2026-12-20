import { ofdXmlElement, renderOFDXmlDocument } from "../../../xml";
import { formatOFDBox, formatOFDMatrix } from "../../../writer/format";
import { OFDSourceError } from "../../error";
import { copySourceMatrix } from "../../model/matrix";
import { serializeSourceTextActions } from "../actions/serialize";
import { copySourceBoundary } from "../../model/boundary";
import type { SourceBase } from "../../model/types";
import { ofdNamespace, sourceChild } from "../../xml/parse";
import { editableSourceDocument } from "../documents";
import type { OFDInsertSharedImageChange } from "../types";
import { sourcePagePlacementEdit } from "../placement";
import { hasSourceDocumentImage } from "../../media/read";
import type { SourceGraphicPlan } from "../graphic-plan";

/**
 * Prepares an image drawing an existing image resource of the document without writing it; many pages can show one
 * stored picture this way, and nothing but the page and the ID maximum changes.
 * @param base - Current source graph.
 * @param change - Insertion naming its resource.
 * @param first - The Document's next free object ID.
 * @returns Page edit and the highest new ID: the image's, or a layer created after it.
 */
export function planSourceSharedImageInsertion(
  base: SourceBase,
  change: OFDInsertSharedImageChange,
  first: number
): SourceGraphicPlan {
  const target = sharedImageTarget(base, change);
  const document = editableSourceDocument(base, target.documentPath);
  const id = Number(change.id);
  const resource = Number(change.resourceId);

  if (
    !Number.isSafeInteger(id) ||
    id < first ||
    String(id) !== change.id ||
    !Number.isSafeInteger(id + 1)
  ) {
    throw new OFDSourceError("Insertion requires a new numeric object ID.");
  }
  if (
    !Number.isSafeInteger(resource) ||
    String(resource) !== change.resourceId ||
    !hasSourceDocumentImage(
      base.entries,
      target.documentPath,
      sourceChild(document, "CommonData")!,
      resource
    )
  ) {
    throw new OFDSourceError("Insertion requires an existing document image resource.");
  }

  const boundary = copySourceBoundary(change.boundary);

  if (boundary.width <= 0 || boundary.height <= 0) {
    throw new OFDSourceError("Inserted content requires positive bounds.");
  }

  const xml = renderOFDXmlDocument(
    ofdXmlElement("ofd:ImageObject", {
      "xmlns:ofd": ofdNamespace,
      ID: id,
      Boundary: formatOFDBox(boundary),
      ResourceID: resource,
      CTM: formatOFDMatrix(
        copySourceMatrix(change.ctm ?? [boundary.width, 0, 0, boundary.height, 0, 0])
      )
    })
  )
    .replace(/\/>\s*$/u, ending => {
      const actions = serializeSourceTextActions(change.actions, "ofd:");
      return actions ? `>${actions}</ofd:ImageObject>` : ending;
    })
    .replace(/^<\?xml[^>]*>\s*/u, "");

  if (target.anchor) {
    return {
      pagePath: target.pagePath,
      documentPath: target.documentPath,
      maximum: id,
      edits: [
        { start: target.anchor.element.outerEnd, end: target.anchor.element.outerEnd, value: xml }
      ]
    };
  }

  const placed = sourcePagePlacementEdit(
    base.xml.get(target.pagePath)!,
    change.placement === "back",
    xml,
    id + 1
  );
  return {
    pagePath: target.pagePath,
    documentPath: target.documentPath,
    maximum: placed.createdLayer ? id + 1 : id,
    edits: [placed.edit]
  };
}

/**
 * @param base - Source graph.
 * @param change - Shared image insertion.
 * @returns Target page, document and optional anchor.
 */
function sharedImageTarget(base: SourceBase, change: OFDInsertSharedImageChange) {
  if (
    (change.anchorKey === undefined) === (change.pagePath === undefined) ||
    (change.placement !== undefined &&
      (change.anchorKey !== undefined ||
        (change.placement !== "front" && change.placement !== "back")))
  ) {
    throw new OFDSourceError("Insertion requires either an anchor or a page.");
  }
  if (change.anchorKey !== undefined) {
    const anchor = base.objects.get(change.anchorKey);
    if (
      !anchor ||
      !anchor.object.transformable ||
      !anchor.element.parent ||
      !["Layer", "PageBlock"].includes(anchor.element.parent.localName)
    ) {
      throw new OFDSourceError("Insertion requires an editable page drawing parent.");
    }
    return { anchor, pagePath: anchor.object.pagePath, documentPath: anchor.object.documentPath };
  }

  const page = base.pages.find(item => item.path === change.pagePath);

  if (!page) {
    throw new OFDSourceError("Unknown target page.");
  }
  return { anchor: undefined, pagePath: page.path, documentPath: page.documentPath };
}
