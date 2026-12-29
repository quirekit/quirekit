import { OFDSourceError } from "../../preservation/error";
import { readPreviewRaster } from "../raster/preview";
import type { OFDPreviewRaster } from "../raster/types";
import { sourceIdentity } from "../../preservation/model/matrix";
import { ofdNamespace, sourceChild } from "../../preservation/xml/parse";
import type { SourceAttribute, SourceElement } from "../../preservation/xml/types";
import type {
  OFDSceneFont,
  OFDSceneGraphic,
  OFDSceneGraphicBase,
  OFDSceneImageBorder,
  OFDScenePaint,
  OFDSceneText
} from "../types";
import { parseSourceDeltas } from "../../preservation/text/placement";
import { readSceneClips } from "./clips";
import { sceneBoolean, sceneNumber, sceneReference } from "./helpers";
import { readScenePaint } from "./paint";
import { readScenePath } from "./path";
import { readScenePlacement } from "./placement";
import { readSceneGlyphTransforms, readSceneTextCodes } from "./text";
import type { SceneContext, SceneResources } from "./types";
import { readSceneActions } from "../actions/read";

/** Verified raster bytes and container type. */
type OFDSceneRaster = OFDPreviewRaster;

const fallbackPaint: OFDScenePaint = Object.freeze({
  fill: "none",
  stroke: "none",
  lineWidth: 0.353,
  dash: Object.freeze([]),
  dashOffset: 0,
  cap: "butt",
  join: "miter",
  miterLimit: 3.528,
  fillRule: "nonzero",
  opacity: 1
});

/**
 * Reads ordered fixed-layout objects, retaining unsupported locations as diagnostics.
 * @param group - Content, Layer, PageBlock or composite content.
 * @param context - Current bounded read lifetime.
 * @param resources - Page-specific resolved references.
 * @param documentPath - Owning document entry.
 * @param pagePath - Owning page entry.
 * @param editable - Whether objects can map to page editing identities.
 * @param depth - Current group recursion depth.
 * @param layerDrawParam - The enclosing layer's `DrawParam`, the default for graphics that name none.
 * @param template - Read-only origin for graphics directly owned by a repeated page.
 * @returns Graphics in the original paint order.
 */
export function readSceneGraphics(
  group: SourceElement,
  context: SceneContext,
  resources: SceneResources,
  documentPath: string,
  pagePath: string,
  editable: boolean,
  depth = 0,
  layerDrawParam?: SourceAttribute,
  template?: OFDSceneGraphicBase["template"]
): readonly OFDSceneGraphic[] {
  if (depth > 48) {
    throw new OFDSourceError("复合内容超出预览深度上限。");
  }

  const result: OFDSceneGraphic[] = [];

  for (const node of group.children) {
    if (node.namespace !== ofdNamespace) {
      continue;
    }
    if (["Content", "Layer", "PageBlock"].includes(node.localName)) {
      const layer = node.localName === "Layer" ? node.attributes.get("DrawParam") : layerDrawParam;
      result.push(
        ...readSceneGraphics(
          node,
          context,
          resources,
          documentPath,
          pagePath,
          editable,
          depth + 1,
          layer,
          template
        )
      );
      continue;
    }
    if (++context.graphicCount > 100_000) {
      throw new OFDSourceError("图元超过预览数量上限。");
    }

    const id = node.attributes.get("ID")?.value;
    const candidate = editable && id ? JSON.stringify([documentPath, pagePath, id]) : undefined;
    const key = candidate && context.source.getObject(candidate) ? candidate : undefined;
    /**
     * @param message - Recoverable preview limitation, independent of source mutation eligibility.
     */
    const report = (message: string): void => {
      context.diagnostics.push(Object.freeze({ pagePath, ...(key ? { key } : {}), message }));
    };

    if (
      !id &&
      ["TextObject", "PathObject", "ImageObject", "CompositeObject"].includes(node.localName)
    ) {
      context.diagnostics.push(Object.freeze({ pagePath, code: "anonymous-object", message: "图元缺少 ID，保留原件并仅作预览，无法直接编辑。" }));
    }

    const { boundary, ctm } = readScenePlacement(node, report);
    const base: OFDSceneGraphicBase = {
      ...(key ? { key } : {}),
      ...(template && { template: { ...template, ...(id && { objectId: id }) } }),
      boundary,
      ctm,
      paint: fallbackPaint,
      clips: Object.freeze([])
    };

    try {
      if (!sceneBoolean(node, "Visible", true)) {
        continue;
      }
      // A pattern's cell is read like a group, its graphics shown only.
      const cell = (content: SourceElement) =>
        readSceneGraphics(content, context, resources, documentPath, pagePath, false, depth + 1);
      // Clip text is read like a text object without an editing identity.
      const clipText = (text: SourceElement) =>
        readClipText(text, context, resources, documentPath, pagePath, depth);
      // A graphic without its own drawing parameter takes its layer's (GB/T 33190 7.7 table 14).
      const painted: SourceElement =
        layerDrawParam && !node.attributes.has("DrawParam")
          ? { ...node, attributes: new Map([...node.attributes, ["DrawParam", layerDrawParam]]) }
          : node;
      const clickActions = readSceneActions(node, "CLICK", resources, context.source, documentPath, report);
      const resolved = {
        ...base,
        ...(clickActions ? { clickActions } : {}),
        paint: readScenePaint(painted, resources, report, cell),
        clips: readSceneClips(node, resources, clipText)
      };
      result.push(
        Object.freeze(
          readGraphic(node, resolved, context, resources, documentPath, pagePath, depth)
        )
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : "此对象需要扩展预览能力。";
      context.diagnostics.push(
        Object.freeze({ pagePath, ...(key ? { key } : {}), message: reason })
      );
      result.push(Object.freeze({ ...base, ctm: sourceIdentity, kind: "unsupported", reason }));
    }
  }
  return Object.freeze(result);
}

/**
 * Interprets one drawing primitive after common placement and style resolution.
 * @param node - Original graphic declaration.
 * @param base - Resolved common graphic properties.
 * @param context - Current bounded read.
 * @param resources - Page-specific references.
 * @param documentPath - Owning document.
 * @param pagePath - Owning page.
 * @param depth - Current content recursion depth.
 * @returns Fully resolved primitive.
 */
function readGraphic(
  node: SourceElement,
  base: OFDSceneGraphicBase,
  context: SceneContext,
  resources: SceneResources,
  documentPath: string,
  pagePath: string,
  depth: number
): OFDSceneGraphic {
  switch (node.localName) {
    case "PathObject": {
      const data = sourceChild(node, "AbbreviatedData")?.text;
      if (data === undefined) {
        throw new OFDSourceError("路径数据缺失。");
      }
      return { ...base, kind: "path", commands: readScenePath(data) };
    }
    case "TextObject": {
      const reference = sceneReference(node.attributes.get("Font")?.value);
      // A font reference that resolves to nothing is shown in a host font, like a font without a file.
      const declared = resources.fonts.get(reference);
      const font: OFDSceneFont =
        declared ?? Object.freeze({ id: `missing:${pagePath}#${reference}`, name: "sans-serif" });
      const size = sceneNumber(node, "Size", 0);
      const horizontalScale = sceneNumber(node, "HScale", 1);
      const charDirection = sceneNumber(node, "CharDirection", 0);
      const readDirection = Number(node.attributes.get("ReadDirection")?.value);

      if (size <= 0 || horizontalScale <= 0 || ![0, 90, 180, 270].includes(charDirection)) {
        throw new OFDSourceError("字号、字宽或字符方向无效。");
      }
      if (!font.data) {
        context.diagnostics.push(
          Object.freeze({
            pagePath,
            ...(base.key ? { key: base.key } : {}),
            code: "host-font",
            message: !declared
              ? `字体资源 ${reference} 不存在，使用本机字体显示。`
              : font.missingFile
                ? `字体文件 ${font.missingFile} 缺失，“${font.name}”使用本机字体显示。`
                : `“${font.name}”使用浏览器可用字体显示。`
          })
        );
      }

      const weight = sceneNumber(node, "Weight", 400);
      const italic = sceneBoolean(node, "Italic", false);

      if (![100, 200, 300, 400, 500, 600, 700, 800, 900].includes(weight)) {
        throw new OFDSourceError("文字字重无效。");
      }
      return {
        ...base,
        kind: "text",
        font,
        size,
        horizontalScale,
        charDirection,
        weight,
        italic,
        ...([90, 180, 270].includes(readDirection) ? { readDirection } : {}),
        codes: readSceneTextCodes(node),
        glyphTransforms: readSceneGlyphTransforms(node)
      };
    }
    case "ImageObject": {
      // An image without `ResourceID` has nothing to show; other readers draw nothing for it either.
      if (!node.attributes.has("ResourceID")) {
        return { ...base, kind: "group", children: [] };
      }
      // `Substitution` names an alternative for other outputs, such as printing; the display uses `ResourceID`.
      const image = readRaster(node.attributes.get("ResourceID")?.value, context, resources);
      const maskReference = node.attributes.get("ImageMask")?.value;
      const border = sourceChild(node, "Border");
      return {
        ...base,
        kind: "image",
        ...image,
        ...(maskReference ? { mask: readRaster(maskReference, context, resources) } : {}),
        ...(border ? { border: readImageBorder(border, resources) } : {})
      };
    }
    case "CompositeObject": {
      const resource = resources.composites.get(
        sceneReference(node.attributes.get("ResourceID")?.value)
      );
      const content = resource && sourceChild(resource, "Content");

      if (!content) {
        throw new OFDSourceError("复合图元资源缺失。");
      }
      return {
        ...base,
        kind: "group",
        children: readSceneGraphics(
          content,
          context,
          resources,
          documentPath,
          pagePath,
          false,
          depth + 1
        )
      };
    }
    default:
      throw new OFDSourceError(`暂不支持 ${node.localName} 的预览。`);
  }
}

/**
 * Reads a clip `Text` with the text object rules, as preview-only graphics.
 * @param node - Clip text declaration.
 * @param context - Current read.
 * @param resources - Page references.
 * @param documentPath - Owning document.
 * @param pagePath - Owning page.
 * @param depth - Content depth.
 * @returns The text graphic.
 */
function readClipText(
  node: SourceElement,
  context: SceneContext,
  resources: SceneResources,
  documentPath: string,
  pagePath: string,
  depth: number
): OFDSceneText {
  const text: SourceElement = { ...node, localName: "TextObject" };
  const base: OFDSceneGraphicBase = {
    ...readScenePlacement(node),
    paint: readScenePaint(text, resources),
    clips: Object.freeze([])
  };
  return Object.freeze(
    readGraphic(text, base, context, resources, documentPath, pagePath, depth) as OFDSceneText
  );
}

/**
 * @param reference - Image resource reference.
 * @param context - Current read.
 * @param resources - Page references.
 * @returns PNG or JPEG bytes; other formats the preview decodes are converted to PNG.
 */
function readRaster(
  reference: string | undefined,
  context: SceneContext,
  resources: SceneResources
): OFDSceneRaster {
  const declared = resources.images.get(sceneReference(reference));
  // A producer may store the file in another resource folder of the document than its BaseLoc names.
  const path =
    declared &&
    (context.readEntry(declared) ? declared : context.source.findMisplacedEntry(declared));
  const data = path ? context.readEntry(path) : undefined;

  if (!data || !path) {
    throw new OFDSourceError("图片资源缺失。");
  }
  return readPreviewRaster(data, path);
}

/**
 * @param node - Image `Border`.
 * @param resources - Colour spaces.
 * @returns The border in boundary millimetres.
 */
function readImageBorder(node: SourceElement, resources: SceneResources): OFDSceneImageBorder {
  const lineWidth = sceneNumber(node, "LineWidth", 0.353);
  const horizontalRadius = sceneNumber(node, "HorizonalCornerRadius", 0);
  const verticalRadius = sceneNumber(node, "VerticalCornerRadius", 0);

  if (!(lineWidth >= 0) || !(horizontalRadius >= 0) || !(verticalRadius >= 0)) {
    throw new OFDSourceError("图片边框参数无效。");
  }
  // The border colour reads like a path stroke colour; `BorderColor` stands in for `StrokeColor`.
  const color = sourceChild(node, "BorderColor");
  const stroke: SourceElement = {
    ...node,
    localName: "PathObject",
    attributes: new Map(),
    children: color ? [{ ...color, localName: "StrokeColor" }] : []
  };
  return Object.freeze({
    lineWidth,
    color: readScenePaint(stroke, resources).stroke,
    horizontalRadius,
    verticalRadius,
    dash: parseSourceDeltas(node.attributes.get("DashPattern")?.value) ?? Object.freeze([]),
    dashOffset: sceneNumber(node, "DashOffset", 0)
  });
}
