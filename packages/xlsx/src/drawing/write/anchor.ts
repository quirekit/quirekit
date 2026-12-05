import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "@quirekit/workbook";
import { creationIdExtension, emuPerCssPixel } from "../namespaces";
import type { XlsxDrawingRect } from "../placement/types";

/** @param kind - Native corner name. @param point - Workbook cell and CSS offset. @returns DrawingML marker in EMU. */
function marker(kind: "from" | "to", { row, column, x, y }: WorkbookDrawingPoint): string {
  return `<xdr:${kind}><xdr:col>${column}</xdr:col><xdr:colOff>${Math.round(x * emuPerCssPixel)}</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>${Math.round(y * emuPerCssPixel)}</xdr:rowOff></xdr:${kind}>`;
}

/** @param id - Persistent object ID. @param other - Additional recognized Office extensions.
 * @returns The drawing extension list with the Office creation ID. */
export function drawingCreationIdXml(id: string, other = ""): string {
  return `<a:extLst><a:ext uri="${creationIdExtension}"><a16:creationId id="{${id.toUpperCase()}}"/></a:ext>${other}</a:extLst>`;
}

/** @param anchor - Exact cell placement. @param content - Encoded shape or graphic frame.
 * @param editAs - Optional native move and resize behavior. @returns Its native two-cell anchor. */
export function drawingAnchorXml({ from, to }: WorkbookDrawingAnchor, content: string, editAs?: "oneCell"): string {
  return `<xdr:twoCellAnchor${editAs ? ' editAs="oneCell"' : ""}>${marker("from", from)}${marker("to", to)}${content}<xdr:clientData/></xdr:twoCellAnchor>`;
}

/** @param from - Cell owning the image. @param frame - Fixed EMU dimensions. @param content - Native picture.
 * @returns An anchor whose size is independent of the row and column sizes. */
export function fixedPictureAnchorXml(from: WorkbookDrawingPoint, { width, height }: XlsxDrawingRect, content: string): string {
  return `<xdr:oneCellAnchor>${marker("from", from)}<xdr:ext cx="${width}" cy="${height}"/>${content}<xdr:clientData/></xdr:oneCellAnchor>`;
}
