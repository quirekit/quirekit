import { groupOFDGlyphTransforms } from "../text/glyphs";
import { ofdXmlElement, type OFDXmlElement } from "../xml";
import type { OFDGraphicObjectState, OFDMatrix } from "../model/types";
import { encodeOFDText, formatOFDBox, formatOFDColor, formatOFDMatrix, formatOFDNumber } from "./format";
import type { OFDAssignedDocument, OFDAssignedGraphic } from "./types";
import { resolveOFDDrawParamId, appendGraphicActions, appendColor, appendClips } from "./graphics/paint";
import { compilePath } from "./paths";

/**
 * Compiles one assigned graphic object.
 *
 * @param graphic - Assigned graphic.
 * @param document - Assigned document.
 * @returns Typed OFD XML element.
 */
export function compileOFDGraphic(
  graphic: OFDAssignedGraphic,
  document: OFDAssignedDocument
): OFDXmlElement {
  if (graphic.source.type === "text") {
    return compileText(graphic, graphic.source, document);
  }
  if (graphic.source.type === "image") {
    return compileImage(graphic, graphic.source, document);
  }
  if (graphic.source.type === "composite") {
    return compileComposite(graphic, graphic.source, document);
  }
  return compilePath(graphic, graphic.source, document);
}

/**
 * Compiles one text object.
 *
 * @param graphic - Assigned graphic.
 * @param source - Text object.
 * @param document - Assigned document.
 * @returns TextObject element.
 */
function compileText(
  graphic: OFDAssignedGraphic,
  source: Extract<OFDGraphicObjectState, { type: "text" }>,
  document: OFDAssignedDocument
): OFDXmlElement {
  const font = document.fonts.find(
    candidate => candidate.source.resourceIndex === source.options.font.resourceIndex
  );
  if (!font) {
    throw new TypeError("Text references an unknown OFD font.");
  }

  const children: OFDXmlElement[] = [];
  appendGraphicActions(children, document, source.options.actions);
  appendClips(children, source.options.clips, source.options.ctm);
  appendColor(children, "ofd:FillColor", source.options.fillColor);
  appendColor(children, "ofd:StrokeColor", source.options.strokeColor);
  const transforms = groupOFDGlyphTransforms(source.options.codes, source.options.glyphTransforms ?? []);
  for (const [index, code] of source.options.codes.entries()) {
    for (const transform of transforms[index]!) {
      children.push(ofdXmlElement("ofd:CGTransform", {
        CodePosition: transform.codePosition,
        CodeCount: transform.codeCount,
        GlyphCount: transform.glyphs.length
      }, [ofdXmlElement("ofd:Glyphs", {}, [transform.glyphs.join(" ")])]));
    }
    children.push(ofdXmlElement("ofd:TextCode", {
      X: formatOFDNumber(code.x),
      Y: formatOFDNumber(code.y),
      DeltaX: code.deltaX?.map(formatOFDNumber).join(" "),
      DeltaY: code.deltaY?.map(formatOFDNumber).join(" ")
    }, [encodeOFDText(code.text)]));
  }
  return ofdXmlElement(
    "ofd:TextObject",
    {
      ID: graphic.id,
      Boundary: formatOFDBox(source.options.boundary),
      Font: font.id,
      DrawParam: resolveOFDDrawParamId(document, source.options.drawParam),
      Size: formatOFDNumber(source.options.size),
      HScale: source.options.horizontalScale,
      LineWidth: source.options.lineWidth === undefined ? undefined : formatOFDNumber(source.options.lineWidth),
      DashPattern: source.options.dashPattern?.map(formatOFDNumber).join(" "),
      Stroke: source.options.strokeColor ? "true" : "false",
      Fill: source.options.fillColor || !source.options.strokeColor ? "true" : "false",
      Weight: source.options.weight,
      Italic: source.options.italic === undefined ? undefined : String(source.options.italic),
      Alpha: source.options.alpha,
      CTM: source.options.ctm ? formatOFDMatrix(source.options.ctm) : undefined
    },
    children
  );
}

/**
 * Compiles one image object.
 *
 * @param graphic - Assigned graphic.
 * @param source - Image object.
 * @param document - Assigned document.
 * @returns ImageObject element.
 */
function compileImage(
  graphic: OFDAssignedGraphic,
  source: Extract<OFDGraphicObjectState, { type: "image" }>,
  document: OFDAssignedDocument
): OFDXmlElement {
  const image =
    document.images.find(candidate => candidate.source === source.image) ??
    document.pageImages.find(candidate => candidate.source === source.image);
  if (!image) {
    throw new TypeError("Image object references an unknown resource.");
  }

  const boundary = source.options.boundary;
  // Image coordinates start at a unit square. Compensate the actual scaling of the
  // image so a caller's clip stays in boundary millimetres even without an explicit CTM.
  const matrix: OFDMatrix = source.options.ctm ?? [boundary.width, 0, 0, boundary.height, 0, 0];
  const children: OFDXmlElement[] = [];
  appendGraphicActions(children, document, source.options.actions);
  appendClips(children, source.options.clips, matrix);
  const border = source.options.border;

  if (border) {
    children.push(
      ofdXmlElement(
        "ofd:Border",
        {
          LineWidth: formatOFDNumber(border.lineWidth),
          HorizonalCornerRadius:
            border.cornerRadius === undefined ? undefined : formatOFDNumber(border.cornerRadius),
          VerticalCornerRadius:
            border.cornerRadius === undefined ? undefined : formatOFDNumber(border.cornerRadius),
          DashPattern: border.dashPattern?.map(formatOFDNumber).join(" ")
        },
        [
          ofdXmlElement("ofd:BorderColor", {
            Value: formatOFDColor(border.color),
            Alpha: border.color.alpha
          })
        ]
      )
    );
  }
  return ofdXmlElement(
    "ofd:ImageObject",
    {
      ID: graphic.id,
      Boundary: formatOFDBox(boundary),
      ResourceID: image.id,
      DrawParam: resolveOFDDrawParamId(document, source.options.drawParam),
      CTM: formatOFDMatrix(matrix),
      Alpha: source.options.alpha
    },
    children
  );
}

/**
 * Compiles one placed reusable composite graphic.
 *
 * @param graphic - Assigned composite object.
 * @param source - Composite object source state.
 * @param document - Assigned document resource graph.
 * @returns CompositeObject element.
 */
function compileComposite(
  graphic: OFDAssignedGraphic,
  source: Extract<OFDGraphicObjectState, { type: "composite" }>,
  document: OFDAssignedDocument
): OFDXmlElement {
  const composite = document.compositeGraphicUnits.find(
    candidate => candidate.source.source === source.composite
  );
  if (!composite) {
    throw new TypeError("CompositeObject references an unknown composite graphic unit.");
  }

  const children: OFDXmlElement[] = [];
  appendGraphicActions(children, document, source.options.actions);
  appendClips(
    children,
    source.options.clips,
    source.options.ctm ?? [
      source.options.boundary.width,
      0,
      0,
      source.options.boundary.height,
      0,
      0
    ]
  );
  return ofdXmlElement(
    "ofd:CompositeObject",
    {
      ID: graphic.id,
      Boundary: formatOFDBox(source.options.boundary),
      ResourceID: composite.id,
      DrawParam: resolveOFDDrawParamId(document, source.options.drawParam),
      Alpha: source.options.alpha,
      CTM: source.options.ctm ? formatOFDMatrix(source.options.ctm) : undefined
    },
    children
  );
}
