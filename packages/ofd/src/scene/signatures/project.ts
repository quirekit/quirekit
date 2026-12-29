import { OFDSourceError } from "../../preservation/error";
import { parseSourceBoundary } from "../../preservation/model/boundary";
import { sourceIdentity } from "../../preservation/model/matrix";
import type { SourceElement } from "../../preservation/xml/types";
import type {
  OFDSceneClip,
  OFDSceneGraphic,
  OFDSceneGraphicBase,
  OFDSceneStampOrigin
} from "../types";
import type { SceneContext } from "../read/types";
import type { SealPicture } from "./types";

/**
 * Maps protected appearance content into page millimetres through existing drawing primitives.
 * @param stamp - StampAnnot location.
 * @param picture - Decoded image.
 * @param path - Resource scope.
 * @param context - Read lifetime and embedded-document owner.
 * @param pagePath - Main page diagnostic target.
 * @param origin - Signature description and StampAnnot the appearance belongs to.
 * @returns Uneditable image or vector group at its native placement.
 */
export function projectSeal(
  stamp: SourceElement,
  picture: SealPicture,
  path: string,
  context: SceneContext,
  pagePath: string,
  origin: OFDSceneStampOrigin
): OFDSceneGraphic {
  const boundary = parseSourceBoundary(stamp.attributes.get("Boundary")?.value ?? "");
  if (boundary.width <= 0 || boundary.height <= 0) {
    throw new OFDSourceError("签章外观尺寸必须大于零。");
  }

  const base: OFDSceneGraphicBase = {
    boundary,
    ctm: sourceIdentity,
    clips: stampClip(stamp),
    stamp: Object.freeze({ ...origin }),
    paint: {
      fill: "none",
      stroke: "none",
      lineWidth: 0,
      dash: [],
      dashOffset: 0,
      cap: "butt",
      join: "miter",
      miterLimit: 4,
      fillRule: "nonzero",
      opacity: 1
    }
  };

  if (picture.format !== "ofd") {
    return Object.freeze({
      ...base,
      kind: "image",
      data: picture.data,
      mime: picture.format === "png" ? "image/png" : "image/jpeg",
      ctm: [boundary.width, 0, 0, boundary.height, 0, 0] as const
    });
  }

  const scene = context.readEmbedded(path, picture.data);
  const page = scene.pages[0];

  if (scene.pages.length !== 1 || !page) {
    throw new OFDSourceError("签章 OFD 外观必须是单页。");
  }
  for (const item of scene.diagnostics) {
    context.diagnostics.push({ pagePath, ...(item.code ? { code: item.code } : {}), message: `签章外观：${item.message}` });
  }

  const sx = boundary.width / page.box.width;
  const sy = boundary.height / page.box.height;
  return Object.freeze({
    ...base,
    kind: "group",
    ...(scene.diagnostics.length && { stamp: Object.freeze({ ...origin, appearanceHasDiagnostics: true }) }),
    ctm: [sx, 0, 0, sy, 0 - page.box.x * sx, 0 - page.box.y * sy] as const,
    children: Object.freeze(page.graphics.map(graphic => isolateGraphic(graphic, path, context)))
  });
}

/**
 * @param stamp - Page appearance.
 * @returns Boundary-local rectangular clipping, before image scaling.
 */
function stampClip(stamp: SourceElement): readonly OFDSceneClip[] {
  const value = stamp.attributes.get("Clip")?.value;
  if (!value) {
    return Object.freeze([]);
  }

  const boundary = parseSourceBoundary(value);
  return Object.freeze([
    {
      transformed: false,
      areas: [
        {
          boundary,
          ctm: sourceIdentity,
          fillRule: "nonzero",
          commands: [
            { type: "move", x: 0, y: 0 },
            { type: "line", x: boundary.width, y: 0 },
            { type: "line", x: boundary.width, y: boundary.height },
            { type: "line", x: 0, y: boundary.height },
            { type: "close" }
          ]
        }
      ]
    }
  ]);
}

/**
 * @param graphic - Embedded scene primitive.
 * @param scope - Containing signature asset.
 * @param context - Outer graphic budget.
 * @returns Primitive with isolated fonts and no editing identity.
 */
function isolateGraphic(
  graphic: OFDSceneGraphic,
  scope: string,
  context: SceneContext
): OFDSceneGraphic {
  if (++context.graphicCount > 100_000) {
    throw new OFDSourceError("图元超过预览数量上限。");
  }

  const { key: _key, ...base } = graphic;

  if (base.kind === "text") {
    return Object.freeze({
      ...base,
      font: Object.freeze({ ...base.font, id: JSON.stringify([scope, base.font.id]) })
    });
  }
  if (base.kind === "group") {
    return Object.freeze({
      ...base,
      children: Object.freeze(base.children.map(child => isolateGraphic(child, scope, context)))
    });
  }
  return Object.freeze(base);
}
