import { ofdXmlElement, renderOFDXmlDocument, type OFDXmlElement } from "../xml";
import type { OFDDocumentUsage } from "../document/types";
import { formatOFDBox } from "./format";
import type { OFDAssignedDocument, OFDAssignedPageBlockChild } from "./types";
import { digestOFDText } from "../resources/digest";
import { ofdDefaultPaperSize } from "./page/area";
import { appendDocumentSemantics, appendText } from "./semantics";

/** Table 4 values of GB/T 33190-2016, including those for the deprecated spellings. */
const standardUsage: Readonly<Record<OFDDocumentUsage, string>> = {
  Normal: "Normal",
  EBook: "EBook",
  ENewsPaper: "ENewsPaper",
  EMagzine: "EMagzine",
  Book: "EBook",
  NewsPaper: "ENewsPaper",
  Magzine: "EMagzine"
};

/**
 * Compiles the package entry point.
 *
 * @param document - Assigned document.
 * @returns Complete `OFD.xml`.
 */
export function createOFDEntryXml(document: OFDAssignedDocument): string {
  const metadata = document.source.metadata;
  const info: OFDXmlElement[] = [ofdXmlElement("ofd:DocID", {}, [resolveDocumentId(document)])];
  appendText(info, "ofd:Title", metadata.title);
  appendText(info, "ofd:Author", metadata.author);
  appendText(info, "ofd:Subject", metadata.subject);
  appendText(info, "ofd:CreationDate", metadata.creationDate);
  appendText(info, "ofd:ModDate", metadata.modificationDate);
  appendText(info, "ofd:DocUsage", metadata.usage && standardUsage[metadata.usage]);

  if (metadata.keywords && metadata.keywords.length > 0) {
    info.push(
      ofdXmlElement(
        "ofd:Keywords",
        {},
        metadata.keywords.map(value => ofdXmlElement("ofd:Keyword", {}, [value]))
      )
    );
  }
  // CT_DocInfo places the producing application after the keywords.
  appendText(info, "ofd:Creator", metadata.creator);
  appendText(info, "ofd:CreatorVersion", metadata.creatorVersion);

  if (document.source.customData.length > 0) {
    info.push(
      ofdXmlElement(
        "ofd:CustomDatas",
        {},
        document.source.customData.map(item =>
          ofdXmlElement("ofd:CustomData", { Name: item.name }, [item.value])
        )
      )
    );
  }
  return renderOFDXmlDocument(
    ofdXmlElement(
      "ofd:OFD",
      {
        "xmlns:ofd": "http://www.ofdspec.org/2016",
        Version: "1.0",
        DocType: "OFD"
      },
      [
        ofdXmlElement("ofd:DocBody", {}, [
          ofdXmlElement("ofd:DocInfo", {}, info),
          ofdXmlElement("ofd:DocRoot", {}, ["Doc_0/Document.xml"])
        ])
      ]
    )
  );
}

/**
 * Compiles the document root and page tree.
 *
 * @param document - Assigned document.
 * @returns Complete `Document.xml`.
 */
export function createOFDDocumentXml(document: OFDAssignedDocument): string {
  const paper = ofdDefaultPaperSize(document);
  const commonData: OFDXmlElement[] = [
    ofdXmlElement("ofd:MaxUnitID", {}, [document.maximumId]),
    ofdXmlElement("ofd:PageArea", {}, [
      ofdXmlElement("ofd:PhysicalBox", {}, [
        formatOFDBox({
          x: 0,
          y: 0,
          width: paper.width,
          height: paper.height
        })
      ])
    ])
  ];

  if (
    document.fonts.length > 0 ||
    document.colorSpaces.length > 0 ||
    document.drawParams.length > 0
  ) {
    commonData.push(ofdXmlElement("ofd:PublicRes", {}, ["PublicRes.xml"]));
  }
  if (document.images.length > 0 || document.compositeGraphicUnits.length > 0) {
    commonData.push(ofdXmlElement("ofd:DocumentRes", {}, ["DocumentRes.xml"]));
  }

  commonData.push(
    ...document.templates.map(template =>
      ofdXmlElement("ofd:TemplatePage", {
        ID: template.id,
        Name: template.source.options.name,
        ZOrder: template.source.options.zOrder,
        BaseLoc: template.documentLocation
      })
    )
  );
  const children: OFDXmlElement[] = [
    ofdXmlElement("ofd:CommonData", {}, commonData),
    ofdXmlElement(
      "ofd:Pages",
      {},
      document.pages.map(page =>
        ofdXmlElement("ofd:Page", {
          ID: page.id,
          BaseLoc: page.documentLocation
        })
      )
    )
  ];
  appendDocumentSemantics(children, document);
  return renderOFDXmlDocument(
    ofdXmlElement(
      "ofd:Document",
      {
        "xmlns:ofd": "http://www.ofdspec.org/2016"
      },
      children
    )
  );
}

/**
 * Resolves or derives a stable document identifier.
 *
 * @param document - Assigned document.
 * @returns Stable identifier.
 */
function resolveDocumentId(document: OFDAssignedDocument): string {
  const explicit = document.source.metadata.documentId?.trim();
  if (explicit) {
    return explicit;
  }

  const evidence = JSON.stringify({
    metadata: document.source.metadata,
    templates: document.templates.map(template => ({
      width: template.source.options.width,
      height: template.source.options.height,
      objects: template.layers.map(layer => collectGraphicIds(layer.objects))
    })),
    pages: document.pages.map(page => ({
      width: page.source.options.width,
      height: page.source.options.height,
      templates: page.source.templates.map(template => template.templateIdentity),
      objects: page.layers.map(layer => collectGraphicIds(layer.objects))
    }))
  });
  return digestOFDText(evidence).slice(0, 32);
}

/**
 * Collects assigned graphic IDs from a layer or nested page-block sequence.
 *
 * @param children - Ordered assigned graphic or page-block children.
 * @returns Ordered recursive graphic identifier evidence.
 */
function collectGraphicIds(children: readonly OFDAssignedPageBlockChild[]): readonly unknown[] {
  return children.map(child =>
    "children" in child ? collectGraphicIds(child.children) : child.id
  );
}
