import { ofdXmlElement, type OFDXmlElement } from "../xml";
import type { OFDDrawParamColor } from "../resources";
import type { OFDAssignedDocument } from "./types";
import { formatOFDNumber } from "./format";

/**
 * Compiles registered color spaces in stable registration order.
 *
 * @param document - Assigned document resource graph.
 * @returns Empty or singleton ColorSpaces resource collection.
 */
export function compileOFDColorSpaces(document: OFDAssignedDocument): OFDXmlElement[] {
  if (document.colorSpaces.length === 0) {
    return [];
  }
  return [
    ofdXmlElement(
      "ofd:ColorSpaces",
      {},
      document.colorSpaces.map(colorSpace =>
        ofdXmlElement(
          "ofd:ColorSpace",
          {
            ID: colorSpace.id,
            Type: colorSpaceTypeToXml(colorSpace.source.options.type),
            BitsPerComponent: colorSpace.source.options.bitsPerComponent
          },
          colorSpace.source.options.palette
            ? [
                ofdXmlElement(
                  "ofd:Palette",
                  {},
                  colorSpace.source.options.palette.map(color =>
                    ofdXmlElement("ofd:CV", {}, [color.map(formatOFDNumber).join(" ")])
                  )
                )
              ]
            : []
        )
      )
    )
  ];
}

/**
 * Compiles registered reusable drawing parameters in stable registration order.
 *
 * @param document - Assigned document resource graph.
 * @returns Empty or singleton DrawParams resource collection.
 */
export function compileOFDDrawParams(document: OFDAssignedDocument): OFDXmlElement[] {
  if (document.drawParams.length === 0) {
    return [];
  }
  return [
    ofdXmlElement(
      "ofd:DrawParams",
      {},
      document.drawParams.map(drawParam => {
        const options = drawParam.source.options;
        const relative = options.relative
          ? document.drawParams.find(candidate => candidate.source === options.relative)
          : undefined;

        if (options.relative && !relative) {
          throw new TypeError("DrawParam references an unknown OFD DrawParam.");
        }
        return ofdXmlElement(
          "ofd:DrawParam",
          {
            ID: drawParam.id,
            Relative: relative?.id,
            LineWidth:
              options.lineWidth === undefined ? undefined : formatOFDNumber(options.lineWidth),
            Join: options.lineJoin,
            Cap: options.lineCap,
            DashOffset:
              options.dashOffset === undefined ? undefined : formatOFDNumber(options.dashOffset),
            DashPattern: options.dashPattern?.map(formatOFDNumber).join(" "),
            MiterLimit:
              options.miterLimit === undefined ? undefined : formatOFDNumber(options.miterLimit)
          },
          [
            ...compileOFDDrawParamPaint("ofd:FillColor", options.fillColor, document),
            ...compileOFDDrawParamPaint("ofd:StrokeColor", options.strokeColor, document)
          ]
        );
      })
    )
  ];
}

/**
 * Compiles a reusable fill or stroke color with its optional color-space ID.
 *
 * @param name - Qualified fill or stroke element name.
 * @param color - Optional typed color value.
 * @param document - Assigned document resource graph.
 * @returns Empty or singleton color child collection.
 */
function compileOFDDrawParamPaint(
  name: "ofd:FillColor" | "ofd:StrokeColor",
  color: OFDDrawParamColor | undefined,
  document: OFDAssignedDocument
): OFDXmlElement[] {
  if (!color) {
    return [];
  }

  const colorSpace = color.colorSpace
    ? document.colorSpaces.find(candidate => candidate.source === color.colorSpace)
    : undefined;

  if (color.colorSpace && !colorSpace) {
    throw new TypeError("DrawParam color references an unknown OFD color space.");
  }
  return [
    ofdXmlElement(name, {
      Value: color.value?.map(formatOFDNumber).join(" "),
      Index: color.index,
      ColorSpace: colorSpace?.id,
      Alpha: color.alpha
    })
  ];
}

/**
 * Maps public device color-space names to GB/T 33190 XML values.
 *
 * @param type - Public typed color-space family.
 * @returns Standard resource XML type token.
 */
function colorSpaceTypeToXml(
  type: "DeviceGray" | "DeviceRGB" | "DeviceCMYK"
): "GRAY" | "RGB" | "CMYK" {
  if (type === "DeviceGray") {
    return "GRAY";
  }
  return type === "DeviceRGB" ? "RGB" : "CMYK";
}
