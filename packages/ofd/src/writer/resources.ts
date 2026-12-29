import { ofdXmlElement, renderOFDXmlDocument, type OFDXmlElement } from "../xml";
import { normalizeOFDAttachmentDate } from "../model/date";
import type { OFDAssignedDocument } from "./types";
import { formatOFDNumber } from "./format";
import { compileOFDPageBlockChild } from "./page/block";
import { compileOFDColorSpaces, compileOFDDrawParams } from "./paint";

/**
 * Compiles public fonts, color spaces, and drawing parameters.
 *
 * @param document - Assigned document.
 * @returns Complete `PublicRes.xml`.
 */
export function createOFDPublicResourcesXml(document: OFDAssignedDocument): string {
  return renderOFDXmlDocument(
    ofdXmlElement(
      "ofd:Res",
      {
        "xmlns:ofd": "http://www.ofdspec.org/2016",
        BaseLoc: "Res"
      },
      [
        ...compileOFDColorSpaces(document),
        ...compileOFDDrawParams(document),
        ...(document.fonts.length > 0
          ? [
              ofdXmlElement(
                "ofd:Fonts",
                {},
                document.fonts.map(font =>
                  ofdXmlElement(
                    "ofd:Font",
                    {
                      ID: font.id,
                      FontName: font.source.options.fontName,
                      FamilyName: font.source.options.familyName,
                      Charset: font.source.options.charset,
                      Bold: font.source.options.bold,
                      Italic: font.source.options.italic,
                      Serif: font.source.options.serif,
                      FixedWidth: font.source.options.fixedWidth
                    },
                    font.relativePath
                      ? [ofdXmlElement("ofd:FontFile", {}, [font.relativePath])]
                      : []
                  )
                )
              )
            ]
          : [])
      ]
    )
  );
}

/**
 * Compiles document multimedia resources.
 *
 * @param document - Assigned document.
 * @returns Complete `DocumentRes.xml`.
 */
export function createOFDDocumentResourcesXml(document: OFDAssignedDocument): string {
  return renderOFDXmlDocument(
    ofdXmlElement(
      "ofd:Res",
      {
        "xmlns:ofd": "http://www.ofdspec.org/2016",
        BaseLoc: "Res"
      },
      [
        ...(document.images.length > 0 || document.media.length > 0
          ? [
              ofdXmlElement(
                "ofd:MultiMedias",
                {},
                [...document.images, ...document.media].map(image =>
                  ofdXmlElement(
                    "ofd:MultiMedia",
                    {
                      ID: image.id,
                      Type: "type" in image.source ? image.source.type : "Image",
                      Format: image.source.format
                    },
                    [ofdXmlElement("ofd:MediaFile", {}, [image.relativePath])]
                  )
                )
              )
            ]
          : []),
        ...(document.compositeGraphicUnits.length > 0
          ? [
              ofdXmlElement(
                "ofd:CompositeGraphicUnits",
                {},
                document.compositeGraphicUnits.map(unit =>
                  ofdXmlElement(
                    "ofd:CompositeGraphicUnit",
                    {
                      ID: unit.id,
                      Width: formatOFDNumber(unit.source.options.width),
                      Height: formatOFDNumber(unit.source.options.height)
                    },
                    compileOFDCompositeUnitChildren(document, unit)
                  )
                )
              )
            ]
          : [])
      ]
    )
  );
}

/**
 * Compiles a composite unit's content as `CT_VectorG` requires: an optional `Thumbnail` element, then a `Content`
 * page block holding the drawings directly. Content carries no ID and no layers, so the unit's layers are written
 * in order as one drawing sequence.
 *
 * @param document - Assigned document resource graph.
 * @param unit - Assigned composite unit.
 * @returns Child elements of the unit.
 */
function compileOFDCompositeUnitChildren(
  document: OFDAssignedDocument,
  unit: OFDAssignedDocument["compositeGraphicUnits"][number]
): OFDXmlElement[] {
  const thumbnail = resolveOFDThumbnailId(document, unit.source.options.thumbnail);
  return [
    ...(thumbnail ? [ofdXmlElement("ofd:Thumbnail", {}, [thumbnail])] : []),
    ofdXmlElement(
      "ofd:Content",
      {},
      unit.layers.flatMap(layer =>
        layer.objects.map(child => compileOFDPageBlockChild(child, document))
      )
    )
  ];
}

/**
 * Resolves an optional composite thumbnail image to its assigned resource ID.
 *
 * @param document - Assigned document resource graph.
 * @param thumbnail - Optional typed thumbnail image handle.
 * @returns Assigned image ID, or undefined without a thumbnail.
 */
function resolveOFDThumbnailId(
  document: OFDAssignedDocument,
  thumbnail: OFDAssignedDocument["source"]["compositeGraphicUnits"][number]["options"]["thumbnail"]
): string | undefined {
  if (!thumbnail) {
    return undefined;
  }

  const image = document.images.find(candidate => candidate.source === thumbnail);

  if (!image) {
    throw new TypeError("Composite graphic unit references an unknown thumbnail.");
  }
  return image.id;
}

/**
 * Compiles attachment metadata.
 *
 * @param document - Assigned document.
 * @returns Complete `Attachments.xml`.
 */
export function createOFDAttachmentsXml(document: OFDAssignedDocument): string {
  return renderOFDXmlDocument(
    ofdXmlElement(
      "ofd:Attachments",
      {
        "xmlns:ofd": "http://www.ofdspec.org/2016"
      },
      document.attachments.map(attachment =>
        ofdXmlElement(
          "ofd:Attachment",
          {
            ID: attachment.id,
            Name: attachment.source.options.name,
            Format: attachment.source.options.format,
            CreationDate: attachment.source.options.creationDate
              ? normalizeOFDAttachmentDate(attachment.source.options.creationDate)
              : undefined,
            ModDate: attachment.source.options.modificationDate
              ? normalizeOFDAttachmentDate(attachment.source.options.modificationDate)
              : undefined,
            Size: Number((attachment.source.data.byteLength / 1024).toFixed(6)),
            Visible: attachment.source.options.visible,
            Usage: attachment.source.options.usage
          },
          [ofdXmlElement("ofd:FileLoc", {}, [attachment.relativePath])]
        )
      )
    )
  );
}
