import { formatQuireMediaResourceKey } from "@quirekit/media";
import { outsetDrawingFrameRect, resolveDrawingOutsideOutline } from "@quirekit/drawing-geometry";
import { createQuirePlayBadgeCommands, qkView } from "@quirekit/renderer";
import type { QuireDrawingObject } from "../../../../../document-profile/types";
import { createQuireWordShapePaintCommands } from "../../../../../drawing/geometry";
import { createEmbeddedDrawingView } from "./embedded-view";
import { createWordDrawingBoxStyle } from "./appearance";
import { createQuireInlineDrawingImageTransform } from "@quirekit/layout/inline";

/**
 * Creates the retained drawing view for a shape, text box, or picture.
 *
 * Picture nodes emit portable identity and crop intent only. Mounted View owns
 * resource resolution and browser-local paint inputs.
 *
 * @param attrs - Canonical drawing object.
 * @returns Renderer-neutral retained drawing view.
 */
export function createWordDrawingView(
  attrs: QuireDrawingObject
): ReturnType<typeof qkView.surface> {
  if (attrs.drawing.kind === "embedded") return createEmbeddedDrawingView(attrs);
  const picture = attrs.drawing.picture ?? null; // validation admits an omitted picture as none
  const pictureTransform = createQuireInlineDrawingImageTransform(attrs.drawing.transform);
  // The fill lies behind the picture; its line is painted outside the picture, over it.
  const outline = picture === null ? undefined : resolveDrawingOutsideOutline(attrs.drawing);
  return qkView.surface({
    id: `word-floating-object:${attrs.objectId}`,
    width: attrs.drawing.extent.width,
    height: attrs.drawing.extent.height,
    ...(picture === null ? {} : { style: createWordDrawingBoxStyle({ ...attrs.drawing.appearance, stroke: { ...attrs.drawing.appearance.stroke, kind: "none" } }) }),
    ...(attrs.drawing.kind !== "picture" || picture === null
      ? { child: qkView.customPaint({
          id: `word-floating-object:${attrs.objectId}:geometry`,
          width: attrs.drawing.extent.width,
          height: attrs.drawing.extent.height,
          paint: (rect, id) => createQuireWordShapePaintCommands(attrs.drawing, rect, id)
        }) }
      : {
          child: qkView.customPaint({ width: attrs.drawing.extent.width, height: attrs.drawing.extent.height,
            paint: (rect, id) => [{
              id,
              kind: "image",
              rect,
              resourceKey: formatQuireMediaResourceKey(picture.source),
              sourceCrop: picture.crop,
              ...(picture.colorAdjustment === undefined ? {} : { colorAdjustment: picture.colorAdjustment }),
              ...(picture.opacity === undefined ? {} : { opacity: picture.opacity }),
              ...(pictureTransform === undefined ? {} : { transform: pictureTransform }),
              ...(picture.intrinsicSize === null ? {} : { sourceSize: picture.intrinsicSize })
            }, ...(picture.playable === true ? createQuirePlayBadgeCommands({ id, rect, layer: "overlay" }) : []), ...(outline === undefined ? []
              : createQuireWordShapePaintCommands(outline.drawing, outsetDrawingFrameRect(rect, outline.outset), `${id}:outline`))]
          })
        })
  });
}
