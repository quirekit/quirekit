import { resolveSourceLocation } from "../../preservation/archive";
import { OFDSourceError } from "../../preservation/error";
import { parseSourceBoundary } from "../../preservation/model/boundary";
import { sourceIdentity } from "../../preservation/model/matrix";
import type { OFDSourcePage } from "../../preservation/types";
import { sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import { readSceneGraphics } from "../read/graphics";
import { sceneBoolean, sceneReference } from "../read/helpers";
import type { SceneContext, SceneResources } from "../read/types";
import type { OFDSceneAnnotation, OFDSceneGraphic, OFDScenePaint } from "../types";

const maximumAnnotations = 1024;

const transparent: OFDScenePaint = Object.freeze({
  fill: "none",
  stroke: "none",
  lineWidth: 0,
  dash: Object.freeze([]),
  dashOffset: 0,
  cap: "butt",
  join: "miter",
  miterLimit: 4,
  fillRule: "nonzero",
  opacity: 1
});

/**
 * Reads the page's standard annotations as read-only appearance groups drawn above the page content.
 * Objects inside an `Appearance` are positioned relative to its `Boundary`, like a page block placed there.
 * @param page - Physical page identity.
 * @param document - Owning document root.
 * @param resources - The page's resolved resources, shared by its annotation appearances.
 * @param context - Shared read lifetime.
 * @returns Visible annotation groups in file order.
 */
export function readPageAnnotations(
  page: OFDSourcePage,
  document: SourceElement,
  resources: SceneResources,
  context: SceneContext
): readonly OFDSceneGraphic[] {
  const graphics: OFDSceneGraphic[] = [];
  /**
   * @param error - Damaged or unsupported annotation evidence.
   */
  const report = (error: unknown): void => {
    context.diagnostics.push(
      Object.freeze({
        pagePath: page.path,
        message: `批注：${error instanceof Error ? error.message : "无法解析。"}`
      })
    );
  };

  try {
    const location = sourceChild(document, "Annotations")?.text.trim();
    if (!location) {
      return graphics;
    }

    const indexPath = resolveSourceLocation(page.documentPath, location);
    const index = context.xml(indexPath);

    if (index.localName !== "Annotations") {
      throw new OFDSourceError("批注索引根节点无效。");
    }
    // The index lists one annotation file per page; a page may appear more than once in damaged files.
    const files = sourceChildren(index, "Page").filter(
      entry => sceneReference(entry.attributes.get("PageID")?.value) === sceneReference(page.id)
    );

    for (const entry of files) {
      const path = resolveSourceLocation(
        indexPath,
        sourceChild(entry, "FileLoc")?.text.trim() ?? ""
      );
      const root = context.xml(path);

      if (root.localName !== "PageAnnot") {
        throw new OFDSourceError("页面批注根节点无效。");
      }

      const annotations = sourceChildren(root, "Annot");

      if (graphics.length + annotations.length > maximumAnnotations) {
        throw new OFDSourceError("批注数量超过预览上限。");
      }
      for (const annotation of annotations) {
        try {
          const graphic = readAnnotation(annotation, resources, context, page);
          if (graphic) {
            graphics.push(graphic);
          }
        } catch (error) {
          report(error);
        }
      }
    }
  } catch (error) {
    report(error);
  }
  return Object.freeze(graphics);
}

/**
 * @param node - One `Annot`.
 * @param resources - Page resources.
 * @param context - Read lifetime.
 * @param page - Owning page.
 * @returns Its appearance group, or undefined when the annotation is hidden.
 */
function readAnnotation(
  node: SourceElement,
  resources: SceneResources,
  context: SceneContext,
  page: OFDSourcePage
): OFDSceneGraphic | undefined {
  if (!sceneBoolean(node, "Visible", true)) {
    return undefined;
  }

  const appearance = sourceChild(node, "Appearance");

  if (!appearance) {
    throw new OFDSourceError("批注缺少外观。");
  }
  if (++context.graphicCount > 100_000) {
    throw new OFDSourceError("图元超过预览数量上限。");
  }
  // Without a Boundary the appearance spans the page, with page coordinates.
  const declared = appearance.attributes.get("Boundary")?.value;
  const boundary = declared
    ? parseSourceBoundary(declared)
    : context.source.getPageArea(page.path)!.physicalBox;
  const subtype = node.attributes.get("Subtype")?.value;
  const creator = node.attributes.get("Creator")?.value;
  const remark = sourceChild(node, "Remark")?.text;
  const annotation: OFDSceneAnnotation = {
    id: node.attributes.get("ID")?.value ?? "",
    type: node.attributes.get("Type")?.value ?? "",
    ...(subtype ? { subtype } : {}),
    ...(creator ? { creator } : {}),
    ...(remark !== undefined ? { remark } : {}),
    print: sceneBoolean(node, "Print", true),
    noZoom: sceneBoolean(node, "NoZoom", false),
    noRotate: sceneBoolean(node, "NoRotate", false)
  };
  return Object.freeze({
    kind: "group",
    boundary,
    ctm: sourceIdentity,
    paint: transparent,
    clips: Object.freeze([]),
    children: readSceneGraphics(
      appearance,
      context,
      resources,
      page.documentPath,
      page.path,
      false
    ),
    annotation: Object.freeze(annotation)
  });
}
