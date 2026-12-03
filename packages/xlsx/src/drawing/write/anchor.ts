import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "@quirekit/workbook";
import { creationIdExtension, emuPerCssPixel } from "../namespaces";

/** @param kind - Native corner name. @param point - Workbook cell and CSS offset. @returns DrawingML marker in EMU. */
function marker(kind: "from" | "to", { row, column, x, y }: WorkbookDrawingPoint): string {
  return `<xdr:${kind}><xdr:col>${column}</xdr:col><xdr:colOff>${Math.round(x * emuPerCssPixel)}</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>${Math.round(y * emuPerCssPixel)}</xdr:rowOff></xdr:${kind}>`;
}

/** @param id - Persistent object ID. @returns The Office drawing creation ID extension. */
export function drawingCreationIdXml(id: string): string {
  return `<a:extLst><a:ext uri="${creationIdExtension}"><a16:creationId id="{${id.toUpperCase()}}"/></a:ext></a:extLst>`;
}

/** @param anchor - Exact cell placement. @param content - Encoded shape or graphic frame. @returns Its native two-cell anchor. */
export function drawingAnchorXml({ from, to }: WorkbookDrawingAnchor, content: string): string {
  return `<xdr:twoCellAnchor>${marker("from", from)}${marker("to", to)}${content}<xdr:clientData/></xdr:twoCellAnchor>`;
}
