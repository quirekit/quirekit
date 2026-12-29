import { ofdXmlElement, type OFDXmlElement } from "../xml";
import type { OFDDestination } from "../document/types";
import type { OFDAction } from "../action";
import type { OFDAssignedDocument } from "./types";
import { formatOFDNumber } from "./format";
import { compileOFDActionRegion } from "../action/region/write";

/** Standard action event selected by the owning OFD structure. */
export type OFDActionEvent = "DO" | "PO" | "CLICK";

/**
 * Compiles an ordered action sequence for one standard event context.
 *
 * @param document - Assigned document used to resolve IDs.
 * @param actions - Typed action targets in execution order.
 * @param event - Standard trigger event required by the owning structure.
 * @returns Actions XML element, or undefined when no actions exist.
 */
export function compileOFDActions(
  document: OFDAssignedDocument,
  actions: readonly OFDAction[],
  event: OFDActionEvent
): OFDXmlElement | undefined {
  if (actions.length === 0) {
    return undefined;
  }
  return ofdXmlElement(
    "ofd:Actions",
    {},
    actions.map(action =>
      ofdXmlElement("ofd:Action", { Event: event }, [
        ...(action.region ? [compileOFDActionRegion(action.region)] : []),
        compileOFDAction(document, action)
      ])
    )
  );
}

/**
 * Compiles a typed action target and resolves every document-local reference.
 *
 * @param document - Assigned document used to resolve IDs.
 * @param action - Typed action target.
 * @returns Typed standard action XML element.
 */
function compileOFDAction(document: OFDAssignedDocument, action: OFDAction): OFDXmlElement {
  if (action.type === "goto") {
    return ofdXmlElement("ofd:Goto", {}, [
      compileOFDActionDestination(document, action.destination)
    ]);
  }
  if (action.type === "goto-bookmark") {
    // Some readers refuse a jump that only names a bookmark, so a declared bookmark's destination is written instead.
    const bookmark = document.source.bookmarks.find(
      candidate => candidate.name === action.bookmark
    );
    return ofdXmlElement("ofd:Goto", {}, [
      bookmark
        ? compileOFDActionDestination(document, bookmark.destination)
        : ofdXmlElement("ofd:Bookmark", { Name: action.bookmark })
    ]);
  }
  if (action.type === "uri") {
    return ofdXmlElement("ofd:URI", {
      URI: action.uri,
      Base: action.base
    });
  }

  if (action.type === "sound" || action.type === "movie") {
    const media = document.media.find(item => item.source === action.media);
    if (!media) throw new TypeError("Action references an unknown OFD media resource.");
    return action.type === "sound" ? ofdXmlElement("ofd:Sound", {
      ResourceID: media.id, Volume: action.volume, Repeat: action.repeat, Synchronous: action.repeat ? undefined : action.synchronous
    }) : ofdXmlElement("ofd:Movie", { ResourceID: media.id, Operator: action.operator });
  }
  const attachment = document.attachments.find(candidate => candidate.source === action.attachment);

  if (!attachment) {
    throw new TypeError("Action references an unknown OFD attachment.");
  }
  return ofdXmlElement("ofd:GotoA", {
    AttachID: attachment.id,
    NewWindow: action.newWindow
  });
}

/**
 * Compiles a page-coordinate destination while resolving its page ID.
 *
 * @param document - Assigned document used to resolve page IDs.
 * @param destination - Typed target page and optional view coordinates.
 * @returns Standard `Dest` XML element.
 */
export function compileOFDActionDestination(
  document: OFDAssignedDocument,
  destination: OFDDestination
): OFDXmlElement {
  const page = document.pages.find(
    candidate => candidate.source.pageIdentity === destination.page.pageIdentity
  );
  if (!page) {
    throw new TypeError("Destination page is not owned by the document.");
  }
  // CT_Dest carries its view coordinates as attributes.
  return ofdXmlElement("ofd:Dest", {
    Type: destination.type ?? "XYZ",
    PageID: page.id,
    Left: optionalValue(destination.left),
    Top: optionalValue(destination.top),
    Right: optionalValue(destination.right),
    Bottom: optionalValue(destination.bottom),
    Zoom: optionalValue(destination.zoom)
  });
}

/**
 * Formats an optional destination coordinate.
 *
 * @param value - Optional numeric value.
 * @returns Attribute text, or undefined to omit the attribute.
 */
function optionalValue(value: number | undefined): string | undefined {
  return value === undefined ? undefined : formatOFDNumber(value);
}
