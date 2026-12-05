import type { WorkbookPivotSlicerView } from "@quirekit/workbook";
import { encodeXlsxText } from "../../worksheet/text";
import { drawingAnchorXml, drawingCreationIdXml } from "../write/anchor";
import { chartXmlText } from "../write/text";
import type { XlsxSlicerDrawingPart, XlsxSlicerFrame } from "./types";
import { slicerCompatibilityNs, slicerDrawingFeatureNs, slicerDrawingNs } from "./xml";

/** @param view - Stable slicer view. @param prior - Native frame in this worksheet, if retained. @returns Its unique native name. */
export function xlsxSlicerViewName(view: WorkbookPivotSlicerView, prior?: XlsxSlicerFrame): string {
  return prior?.name ?? "Slicer_" + view.id.replaceAll("-", "");
}

/** @param part - Native slicer placement and fallback label. @returns Shared DrawingML anchor. */
export function writeXlsxSlicerFrame({ slicer, caption }: XlsxSlicerDrawingPart): string {
  const name = chartXmlText(encodeXlsxText(slicer.name));
  const identity = drawingCreationIdXml(slicer.id);
  const properties = `<xdr:nvGraphicFramePr><xdr:cNvPr id="${slicer.frameId}" name="${name}">${identity}</xdr:cNvPr><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>`;
  const transform = '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>';
  const graphic = `<a:graphic><a:graphicData uri="${slicerDrawingNs}"><sle:slicer xmlns:sle="${slicerDrawingNs}" name="${name}"/></a:graphicData></a:graphic>`;
  const fallback = `<xdr:sp><xdr:nvSpPr><xdr:cNvPr id="${slicer.frameId}" name=""/><xdr:cNvSpPr><a:spLocks noTextEdit="1"/></xdr:cNvSpPr></xdr:nvSpPr>`
    + '<xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></xdr:spPr>'
    + `<xdr:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${chartXmlText(caption)}</a:t></a:r></a:p></xdr:txBody></xdr:sp>`;
  return drawingAnchorXml(slicer.anchor, `<mc:AlternateContent xmlns:mc="${slicerCompatibilityNs}"><mc:Choice xmlns:a14="${slicerDrawingFeatureNs}" Requires="a14">`
    + `<xdr:graphicFrame>${properties}${transform}${graphic}</xdr:graphicFrame></mc:Choice><mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`, "oneCell");
}
