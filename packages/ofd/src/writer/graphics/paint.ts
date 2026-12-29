import { ofdXmlElement, type OFDXmlElement } from "../../xml";
import type { OFDClip, OFDColor, OFDGradient, OFDMatrix, OFDTextOrigin } from "../../model/types";
import type { OFDAction } from "../../action";
import type { OFDDrawParam } from "../../resources";
import { formatOFDBox, formatOFDColor, formatOFDMatrix, formatOFDNumber, formatOFDPath } from "../format";
import type { OFDAssignedDocument } from "../types";
import { compileOFDActions } from "../action";
import { isIdentity, invert } from "../transform";

/**
 * Resolves one graphic's optional drawing-parameter resource ID.
 *
 * @param document - Assigned document resource graph.
 * @param drawParam - Optional typed drawing-parameter handle.
 * @returns Assigned numeric ID, or undefined when no parameter is selected.
 */
export function resolveOFDDrawParamId(
  document: OFDAssignedDocument,
  drawParam: OFDDrawParam | undefined
): string | undefined {
  if (!drawParam) {
    return undefined;
  }

  const assigned = document.drawParams.find(candidate => candidate.source === drawParam);

  if (!assigned) {
    throw new TypeError("Graphic references an unknown OFD DrawParam.");
  }
  return assigned.id;
}

/**
 * Appends graphic click actions; called first, since CT_GraphicUnit puts Actions before Clips and paint.
 *
 * @param children - Mutable graphic child sink.
 * @param document - Assigned document when actions need reference resolution.
 * @param actions - Optional ordered graphic actions.
 */
export function appendGraphicActions(
  children: OFDXmlElement[],
  document: OFDAssignedDocument | undefined,
  actions: readonly OFDAction[] | undefined
): void {
  if (!document || !actions) {
    return;
  }
  const compiled = compileOFDActions(document, actions, "CLICK");
  if (compiled) {
    children.push(compiled);
  }
}

/**
 * Appends one optional color element.
 *
 * @param children - Mutable child sink.
 * @param name - Qualified color element name.
 * @param color - Optional color.
 */
export function appendColor(
  children: OFDXmlElement[],
  name: "ofd:FillColor" | "ofd:StrokeColor",
  color: OFDColor | undefined
): void {
  if (!color) {
    return;
  }
  children.push(
    ofdXmlElement(name, {
      Value: formatOFDColor(color),
      Alpha: color.alpha
    }, color.gradient ? [compileGradient(color.gradient)] : [])
  );
}

/**
 * Compiles a gradient as the axial or radial shading of GB/T 33190-2016, 8.3.4.
 *
 * @param gradient - Gradient.
 * @returns Shading element.
 */
function compileGradient(gradient: OFDGradient): OFDXmlElement {
  const segments = gradient.stops.map(({ position, color }) => ofdXmlElement("ofd:Segment", { Position: formatOFDNumber(position) },
    [ofdXmlElement("ofd:Color", { Value: formatOFDColor(color), Alpha: color.alpha })]));
  /** @param point - Point. @returns Its coordinates. */
  const at = (point: OFDTextOrigin): string => `${formatOFDNumber(point.x)} ${formatOFDNumber(point.y)}`;
  return gradient.type === "axial"
    ? ofdXmlElement("ofd:AxialShd", { Extend: 3, StartPoint: at(gradient.start), EndPoint: at(gradient.end) }, segments)
    : ofdXmlElement("ofd:RadialShd", { StartPoint: at(gradient.center), StartRadius: 0, EndPoint: at(gradient.center),
      EndRadius: formatOFDNumber(gradient.radius), Extend: 2 }, segments);
}

/**
 * Appends object clipping areas, which are given in the object's boundary space and are not moved by its CTM.
 *
 * GB/T 33190-2016 defines no flag for that; readers apply the object's CTM to its clips, so a transformed object
 * gets the inverse of its CTM on every clip area.
 *
 * @param children - Mutable child sink.
 * @param clips - Optional clipping areas.
 * @param ctm - The object's effective transformation, if any.
 */
export function appendClips(
  children: OFDXmlElement[],
  clips: readonly OFDClip[] | undefined,
  ctm?: OFDMatrix
): void {
  if (!clips || clips.length === 0) {
    return;
  }
  const inverse = ctm && !isIdentity(ctm) ? invert(ctm) : undefined;
  children.push(
    ofdXmlElement(
      "ofd:Clips",
      {},
      clips.map(clip =>
        ofdXmlElement("ofd:Clip", {}, [
          ofdXmlElement("ofd:Area", { CTM: inverse ? formatOFDMatrix(inverse) : undefined }, [
            ofdXmlElement(
              "ofd:Path",
              {
                Boundary: formatOFDBox(clip.boundary),
                Stroke: false,
                Fill: true,
                Rule: clip.fillRule
              },
              [ofdXmlElement("ofd:AbbreviatedData", {}, [formatOFDPath(clip.commands)])]
            )
          ])
        ])
      )
    )
  );
}
