import { ofdXmlElement, type OFDXmlElement } from "../xml";
import type { OFDGraphicObjectState } from "../model/types";
import { formatOFDBox, formatOFDMatrix, formatOFDNumber, formatOFDPath } from "./format";
import type { OFDAssignedDocument, OFDAssignedGraphic } from "./types";
import { resolveOFDDrawParamId, appendGraphicActions, appendColor, appendClips } from "./graphics/paint";

/**
 * Compiles one path object.
 *
 * @param graphic - Assigned graphic.
 * @param source - Path object.
 * @param document - Assigned document.
 * @returns PathObject element.
 */
export function compilePath(
  graphic: OFDAssignedGraphic,
  source: Extract<OFDGraphicObjectState, { type: "path" }>,
  document: OFDAssignedDocument
): OFDXmlElement {
  const children: OFDXmlElement[] = [];
  appendGraphicActions(children, document, source.options.actions);
  appendClips(children, source.options.clips, source.options.ctm);
  // CT_Path orders StrokeColor before FillColor, unlike CT_Text.
  appendColor(children, "ofd:StrokeColor", source.options.strokeColor);
  appendColor(children, "ofd:FillColor", source.options.fillColor);
  children.push(ofdXmlElement("ofd:AbbreviatedData", {}, [formatOFDPath(source.options.commands)]));
  return ofdXmlElement(
    "ofd:PathObject",
    {
      ID: graphic.id,
      Boundary: formatOFDBox(source.options.boundary),
      DrawParam: resolveOFDDrawParamId(document, source.options.drawParam),
      Stroke: source.options.strokeColor ? "true" : "false",
      Fill: source.options.fillColor ? "true" : "false",
      Rule: source.options.fillRule,
      LineWidth:
        source.options.lineWidth === undefined
          ? undefined
          : formatOFDNumber(source.options.lineWidth),
      Cap: source.options.lineCap,
      Join: source.options.lineJoin,
      MiterLimit: source.options.miterLimit === undefined ? undefined : formatOFDNumber(source.options.miterLimit),
      DashPattern: source.options.dashPattern?.map(formatOFDNumber).join(" "),
      Alpha: source.options.alpha,
      CTM: source.options.ctm ? formatOFDMatrix(source.options.ctm) : undefined
    },
    children
  );
}
