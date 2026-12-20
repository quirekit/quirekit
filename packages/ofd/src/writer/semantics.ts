import { ofdXmlElement, type OFDXmlElement } from "../xml";
import type { OFDOutlineOptions, OFDPermissions, OFDViewerPreferences } from "../document/types";
import { compileOFDActionDestination, compileOFDActions } from "./action";
import { formatOFDNumber } from "./format";
import type { OFDAssignedDocument } from "./types";

/**
 * Appends optional document semantics in standard order.
 *
 * @param children - Mutable document child sink.
 * @param document - Assigned document.
 */
export function appendDocumentSemantics(children: OFDXmlElement[], document: OFDAssignedDocument): void {
  if (document.source.outlines.length > 0) {
    children.push(
      ofdXmlElement(
        "ofd:Outlines",
        {},
        document.source.outlines.map(outline => compileOutline(document, outline))
      )
    );
  }
  if (document.source.permissions) {
    children.push(compilePermissions(document.source.permissions));
  }

  const documentOpenActions = compileOFDActions(
    document,
    document.source.documentOpenActions,
    "DO"
  );

  if (documentOpenActions) {
    children.push(documentOpenActions);
  }
  if (document.source.viewerPreferences) {
    children.push(compileViewerPreferences(document.source.viewerPreferences));
  }
  if (document.source.bookmarks.length > 0) {
    children.push(
      ofdXmlElement(
        "ofd:Bookmarks",
        {},
        document.source.bookmarks.map(bookmark =>
          ofdXmlElement("ofd:Bookmark", { Name: bookmark.name }, [
            compileOFDActionDestination(document, bookmark.destination)
          ])
        )
      )
    );
  }
  if (document.pages.some(page => page.annotations.length > 0)) {
    children.push(ofdXmlElement("ofd:Annotations", {}, ["Annotations.xml"]));
  }
  if (document.attachments.length > 0) {
    children.push(ofdXmlElement("ofd:Attachments", {}, ["Attachments.xml"]));
  }
}

/**
 * Compiles one outline node recursively.
 *
 * @param document - Assigned document.
 * @param outline - Outline node.
 * @returns OutlineElem element.
 */
function compileOutline(document: OFDAssignedDocument, outline: OFDOutlineOptions): OFDXmlElement {
  const children: OFDXmlElement[] = [];
  const actions = [
    ...(outline.destination
      ? [
          {
            type: "goto" as const,
            destination: outline.destination
          }
        ]
      : []),
    ...(outline.actions ?? [])
  ];
  const compiledActions = compileOFDActions(document, actions, "CLICK");

  if (compiledActions) {
    children.push(compiledActions);
  }

  children.push(...(outline.children ?? []).map(child => compileOutline(document, child)));
  return ofdXmlElement(
    "ofd:OutlineElem",
    {
      Title: outline.title,
      Count: countOutlineChildren(outline),
      Expanded: outline.expanded
    },
    children
  );
}

/**
 * Counts leaf nodes below one outline node.
 *
 * @param outline - Outline node.
 * @returns Leaf-node count.
 */
function countOutlineChildren(outline: OFDOutlineOptions): number {
  return (outline.children ?? []).reduce(
    (count, child) =>
      count + ((child.children?.length ?? 0) === 0 ? 1 : countOutlineChildren(child)),
    0
  );
}

/**
 * Compiles document permissions.
 *
 * @param permissions - Permission policy.
 * @returns Permissions element.
 */
function compilePermissions(permissions: OFDPermissions): OFDXmlElement {
  const children: OFDXmlElement[] = [];
  appendBoolean(children, "ofd:Edit", permissions.edit);
  appendBoolean(children, "ofd:Annot", permissions.annotate);
  appendBoolean(children, "ofd:Export", permissions.export);
  appendBoolean(children, "ofd:Signature", permissions.signature);
  appendBoolean(children, "ofd:Watermark", permissions.watermark);
  appendBoolean(children, "ofd:PrintScreen", permissions.printScreen);

  if (permissions.print !== undefined || permissions.printCopies !== undefined) {
    children.push(
      ofdXmlElement("ofd:Print", {
        Printable: permissions.print ?? true,
        Copies: permissions.printCopies
      })
    );
  }
  return ofdXmlElement("ofd:Permissions", {}, children);
}

/**
 * Compiles viewer preferences.
 *
 * @param preferences - Viewer preferences.
 * @returns VPreferences element.
 */
function compileViewerPreferences(preferences: OFDViewerPreferences): OFDXmlElement {
  const children: OFDXmlElement[] = [];
  appendText(children, "ofd:PageMode", preferences.pageMode);
  appendText(children, "ofd:PageLayout", preferences.pageLayout);
  appendText(children, "ofd:TabDisplay", preferences.tabDisplay);
  appendBoolean(children, "ofd:HideToolbar", preferences.hideToolbar);
  appendBoolean(children, "ofd:HideMenubar", preferences.hideMenubar);
  appendBoolean(children, "ofd:HideWindowUI", preferences.hideWindowUI);

  if (preferences.zoomMode !== undefined) {
    appendText(children, "ofd:ZoomMode", preferences.zoomMode);
  } else if (preferences.zoomScale !== undefined) {
    children.push(ofdXmlElement("ofd:Zoom", {}, [formatOFDNumber(preferences.zoomScale)]));
  }
  return ofdXmlElement("ofd:VPreferences", {}, children);
}

/**
 * Appends one optional text element.
 *
 * @param target - Mutable element sink.
 * @param name - Qualified element name.
 * @param value - Optional text.
 */
export function appendText(target: OFDXmlElement[], name: string, value: string | undefined): void {
  if (value !== undefined && value.length > 0) {
    target.push(ofdXmlElement(name, {}, [value]));
  }
}

/**
 * Appends one optional boolean element.
 *
 * @param target - Mutable element sink.
 * @param name - Qualified element name.
 * @param value - Optional boolean.
 */
function appendBoolean(target: OFDXmlElement[], name: string, value: boolean | undefined): void {
  if (value !== undefined) {
    target.push(ofdXmlElement(name, {}, [String(value)]));
  }
}
