import { OFDSourceError } from "../../preservation/error";
import { parseSourceBoundary } from "../../preservation/model/boundary";
import { parseSourceMatrix, sourceIdentity } from "../../preservation/model/matrix";
import { sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneClip, OFDSceneClipArea, OFDSceneText } from "../types";
import { sceneBoolean } from "./helpers";
import { readScenePaint } from "./paint";
import { readScenePath } from "./path";
import type { SceneResources } from "./types";

/**
 * Reads clip regions in object coordinates: filled or stroked paths, with their own transforms, and text.
 * @param node - Owning graphic.
 * @param resources - Drawing parameters for stroked clip paths.
 * @param readText - Reads a clip `Text` as text graphics.
 * @returns Intersected clips with unioned areas.
 */
export function readSceneClips(
  node: SourceElement,
  resources: SceneResources,
  readText: (text: SourceElement) => OFDSceneText
): readonly OFDSceneClip[] {
  const clips = sourceChild(node, "Clips");
  if (!clips) {
    return Object.freeze([]);
  }
  return Object.freeze(
    sourceChildren(clips, "Clip").map(clip =>
      Object.freeze({
        transformed: sceneBoolean(clips, "TransFlag", true),
        areas: Object.freeze(
          sourceChildren(clip, "Area").map(area => readArea(area, resources, readText))
        )
      })
    )
  );
}

/**
 * @param area - Clip `Area`.
 * @param resources - Drawing parameters.
 * @param readText - Reads a clip `Text`.
 * @returns One clip area.
 */
function readArea(
  area: SourceElement,
  resources: SceneResources,
  readText: (text: SourceElement) => OFDSceneText
): OFDSceneClipArea {
  const ctm = parseSourceMatrix(area.attributes.get("CTM")?.value);
  const declared = sourceChild(area, "Path") ?? sourceChild(area, "Text");

  if (!declared) {
    throw new OFDSourceError("裁剪区域缺少路径或文字。");
  }
  // The area's drawing parameter applies to its path or text unless that declares its own.
  const inherited = declared.attributes.has("DrawParam")
    ? undefined
    : area.attributes.get("DrawParam");
  const node: SourceElement = inherited
    ? { ...declared, attributes: new Map([...declared.attributes, ["DrawParam", inherited]]) }
    : declared;
  const boundary = node.attributes.get("Boundary")?.value;

  if (!boundary) {
    throw new OFDSourceError("裁剪区域缺少边界。");
  }
  if (node.localName === "Text") {
    const text = readText(node);
    return Object.freeze({
      boundary: text.boundary,
      ctm,
      commands: Object.freeze([]),
      fillRule: "nonzero" as const,
      text
    });
  }

  const data = sourceChild(node, "AbbreviatedData")?.text;

  if (!data) {
    throw new OFDSourceError("裁剪路径缺失。");
  }
  // Fill and stroke follow the path defaults (stroked, not filled); only the geometry of the paint matters here.
  const fill = sceneBoolean(node, "Fill", false);
  const stroked = sceneBoolean(node, "Stroke", true);
  const paint = stroked ? readScenePaint(node, resources) : undefined;
  const pathCtm = node.attributes.has("CTM")
    ? parseSourceMatrix(node.attributes.get("CTM")?.value)
    : undefined;
  return Object.freeze({
    boundary: parseSourceBoundary(boundary),
    ctm,
    commands: readScenePath(data),
    fillRule:
      node.attributes.get("Rule")?.value === "Even-Odd"
        ? ("evenodd" as const)
        : ("nonzero" as const),
    ...(fill ? {} : { fill: false }),
    ...(paint
      ? {
          stroke: Object.freeze({
            lineWidth: paint.lineWidth,
            dash: paint.dash,
            dashOffset: paint.dashOffset,
            cap: paint.cap,
            join: paint.join,
            miterLimit: paint.miterLimit
          })
        }
      : {}),
    ...(pathCtm && pathCtm.some((value, index) => value !== sourceIdentity[index])
      ? { pathCtm }
      : {})
  });
}
