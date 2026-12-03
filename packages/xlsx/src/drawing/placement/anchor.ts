import type { WorkbookDrawingAnchor, WorkbookDrawingPoint } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { children } from "../../opc/xml";
import { readDrawingMarker } from "./marker";
import { drawingMainNamespace, drawingNamespace, emuPerCssPixel } from "../namespaces";

/** @param parent - Optional parent in either DrawingML namespace. @param name - Child local name.
 * @param namespace - Namespace owning the element. @returns Matching direct child. */
export function drawingElement(parent: Element | undefined, name: string, namespace = drawingMainNamespace): Element | undefined {
  return parent && children(parent, name).find(child => child.namespaceURI === namespace);
}

/** @param node - Native coordinate element. @param key - Coordinate or extent attribute. @returns Unscaled CSS pixels. */
function pixels(node: Element | undefined, key: string): number {
  const value = node?.getAttribute(key)?.trim();
  const units = value && /^[+-]?\d+$/u.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(units) ? units / emuPerCssPixel : NaN;
}

/** @param location - The fixed position in worksheet pixels. @returns A marker relative to the sheet origin. */
function origin(location: Element | undefined): WorkbookDrawingPoint | null {
  const x = pixels(location, "x"), y = pixels(location, "y");
  return Number.isFinite(x) && Number.isFinite(y) ? { row: 0, column: 0, x, y } : null;
}

/** @param from - Origin or relative cell marker. @param extent - Fixed native width and height. @param allowFlat - Allow one zero axis.
 * @returns Far corner relative to the same marker. */
function fixedCorner(from: WorkbookDrawingPoint | null, extent: Element | undefined, allowFlat: boolean): WorkbookDrawingPoint | null {
  const width = pixels(extent, "cx"), height = pixels(extent, "cy");
  const spans = allowFlat ? width >= 0 && height >= 0 && width + height > 0 : width > 0 && height > 0;
  return from && spans ? { ...from, x: from.x + width, y: from.y + height } : null;
}

/** @param node - Native anchor variant. @param transform - Shape position and extent. @param sheetId - Source sheet.
 * @param allowFlat - Permit one coincident axis of a connector. @param allowPoint - Keep coincident bindings.
 * @returns Two corners expressed as independent pixel offsets from their respective cells. */
export function readDrawingAnchor(node: Element, transform: Element | undefined, sheetId: string, allowFlat = false,
  allowPoint = false): WorkbookDrawingAnchor | undefined {
  let from = readDrawingMarker(drawingElement(node, "from", drawingNamespace));
  let to: WorkbookDrawingPoint | null;
  const behavior = node.getAttribute("editAs");
  switch (node.localName) {
    case "oneCellAnchor":
      to = fixedCorner(from, drawingElement(node, "ext", drawingNamespace), allowFlat);
      break;
    case "absoluteAnchor":
      from = origin(drawingElement(node, "pos", drawingNamespace));
      to = fixedCorner(from, drawingElement(node, "ext", drawingNamespace), allowFlat);
      break;
    case "twoCellAnchor": {
      const end = readDrawingMarker(drawingElement(node, "to", drawingNamespace));
      const extent = drawingElement(transform, "ext");
      if (behavior === "absolute") {
        const fixed = origin(drawingElement(transform, "off"));
        to = fixedCorner(fixed, extent, allowFlat);
        // Some producers use zero-sized transforms and encode the original frame in the markers.
        if (to) from = fixed;
        else to = end;
      } else {
        to = behavior === "oneCell" ? fixedCorner(from, extent, allowFlat) ?? end : end;
      }
      break;
    }
    default: return undefined;
  }
  if (!from || !to) return;
  const across = to.column - from.column || to.x - from.x;
  const down = to.row - from.row || to.y - from.y;
  if (allowFlat ? across < 0 || down < 0 || (!allowPoint && !across && !down) : across <= 0 || down <= 0) return;
  return { sheetId, from, to };
}
