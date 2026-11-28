import { OFDDocument } from "../../document/document";
import { ofdXmlElement, renderOFDXmlDocument } from "../../xml";
import { formatOFDBox, formatOFDMatrix, formatOFDPath } from "../../writer/format";
import type { OFDPathCommand } from "../../model/types";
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
import type {
  OFDInsertGridChange,
  OFDInsertImageChange,
  OFDInsertSharedImageChange
} from "./types";
import { sourcePagePlacementEdit } from "./placement";
import { hasSourceDocumentImage } from "../media/read";
import {
  writeSourceGraphicPlan,
  writeSourceMaxUnitId,
  type SourceGraphicPlan
} from "./graphic-plan";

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

/**
 * Prepares a fixed grid insertion without writing it.
 * @param base - Current source graph.
 * @param change - Grid intent.
 * @param first - The Document's next free object ID.
 * @returns Page edit after the anchor and the grid's ID as the highest new one.
 */
export function planSourceGridInsertion(
  base: SourceBase,
  change: OFDInsertGridChange,
  first: number
): SourceGraphicPlan {
  const anchor = base.objects.get(change.anchorKey);

  if (
    !anchor ||
    !anchor.object.transformable ||
    !anchor.element.parent ||
    !["Layer", "PageBlock"].includes(anchor.element.parent.localName)
  ) {
    throw new OFDSourceError("Insertion requires an editable page drawing parent.");
  }

  editableSourceDocument(base, anchor.object.documentPath);
  const id = Number(change.id);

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
  if (
    !Number.isInteger(change.rows) ||
    change.rows < 1 ||
    change.rows > 100 ||
    !Number.isInteger(change.columns) ||
    change.columns < 1 ||
    change.columns > 20
  ) {
    throw new OFDSourceError("Invalid table dimensions.");
  }

  const commands: OFDPathCommand[] = [];

  for (let row = 0; row <= change.rows; row++) {
    const y = (boundary.height * row) / change.rows;
    commands.push({ type: "move", x: 0, y }, { type: "line", x: boundary.width, y });
  }
  for (let column = 0; column <= change.columns; column++) {
    const x = (boundary.width * column) / change.columns;
    commands.push({ type: "move", x, y: 0 }, { type: "line", x, y: boundary.height });
  }

  const xml = renderOFDXmlDocument(
    ofdXmlElement(
      "ofd:PathObject",
      {
        "xmlns:ofd": ofdNamespace,
        ID: id,
        Boundary: formatOFDBox(boundary),
        Stroke: "true",
        Fill: "false",
        LineWidth: 0.2
      },
      [
        ofdXmlElement("ofd:StrokeColor", { Value: "160 168 180" }),
        ofdXmlElement("ofd:AbbreviatedData", {}, [formatOFDPath(commands)])
      ]
    )
  );
  // Original source intervals preserve neighbouring drawings while each inserted node declares its namespace.
  return {
    pagePath: anchor.object.pagePath,
    documentPath: anchor.object.documentPath,
    maximum: id,
    edits: [
      {
        start: anchor.element.outerEnd,
        end: anchor.element.outerEnd,
        value: xml.replace(/^<\?xml[^>]*>\s*/u, "")
      }
    ]
  };
}
