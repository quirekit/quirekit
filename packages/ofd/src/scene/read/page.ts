import { resolveSourceLocation } from "../../preservation/archive";
import { OFDSourceError } from "../../preservation/error";
import type { OFDSourcePage } from "../../preservation/types";
import { sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneGraphic, OFDScenePage } from "../types";
import { readSceneGraphics } from "./graphics";
import { sceneReference } from "./helpers";
import { readSceneResources } from "./resources";
import type { SceneContext } from "./types";
import { readPageSignatures } from "../signatures/page";
import { readPageAnnotations } from "../annotations/page";
import { readScenePageRotation, rotateScenePage } from "./rotation";

/**
 * Derives a complete page without sharing its local interpretation state.
 * @param page - Current native page identity.
 * @param context - Current page's resource and dependency owner.
 * @returns Complete display output in page millimetres.
 */
export function readScenePage(page: OFDSourcePage, context: SceneContext): OFDScenePage {
  const document = context.xml(page.documentPath);
  const root = context.xml(page.path);
  const area = context.source.getPageArea(page.path);

  if (!area) {
    throw new OFDSourceError("页面缺少物理尺寸，无法按原版式显示。");
  }

  const box = area.physicalBox;

  if (box.width <= 0 || box.height <= 0) {
    throw new OFDSourceError("页面尺寸必须大于零。");
  }

  const templates = readTemplates(root, document, page.documentPath, page.path, context);
  const resources = readSceneResources(context, document, page.documentPath, root, page.path);
  const content = sourceChild(root, "Content");
  const graphics = content
    ? readSceneGraphics(content, context, resources, page.documentPath, page.path, true)
    : [];
  // Annotations draw above the page content and templates; signatures stay on top of everything.
  const annotations = readPageAnnotations(page, document, resources, context);
  const signatures = readPageSignatures(page, context);
  const drawn = [
    ...templates.background,
    ...graphics,
    ...templates.foreground,
    ...annotations,
    ...signatures
  ];
  // A page its producer turned shows turned, read-only.
  const rotation = readScenePageRotation(root, document);

  if (rotation) {
    const turned = rotateScenePage(box, drawn, rotation);
    return Object.freeze({
      path: page.path,
      box: turned.box,
      contentBox: turned.box,
      fonts: resources.fonts,
      graphics: turned.graphics
    });
  }
  return Object.freeze({
    path: page.path,
    box,
    contentBox: area.contentBox ?? box,
    fonts: resources.fonts,
    graphics: Object.freeze(drawn)
  });
}

/**
 * Resolves template content around the editable page body in original z order.
 * @param page - Current page root.
 * @param document - Owning document root.
 * @param documentPath - Owning document entry.
 * @param pagePath - Main page entry for diagnostics.
 * @param context - Bounded scene read.
 * @returns Background and foreground template graphics.
 */
function readTemplates(
  page: SourceElement,
  document: SourceElement,
  documentPath: string,
  pagePath: string,
  context: SceneContext
): { background: OFDSceneGraphic[]; foreground: OFDSceneGraphic[] } {
  const common = sourceChild(document, "CommonData");
  const declarations = common ? sourceChildren(common, "TemplatePage") : [];
  const background: OFDSceneGraphic[] = [];
  const foreground: OFDSceneGraphic[] = [];

  for (const reference of sourceChildren(page, "Template")) {
    const id = sceneReference(reference.attributes.get("TemplateID")?.value);
    const entry = declarations.find(
      candidate => sceneReference(candidate.attributes.get("ID")?.value) === id
    );
    const location = entry?.attributes.get("BaseLoc")?.value;

    if (!location) {
      throw new OFDSourceError("模板页引用缺失。");
    }

    const path = resolveSourceLocation(documentPath, location);
    const root = context.xml(path);

    if (sourceChildren(root, "Template").length) {
      throw new OFDSourceError("嵌套模板需要扩展预览能力。");
    }

    const content = sourceChild(root, "Content");

    if (!content) {
      continue;
    }

    const resources = readSceneResources(context, document, documentPath, root, path);
    const graphics = readSceneGraphics(content, context, resources, documentPath, pagePath, false);
    const order =
      reference.attributes.get("ZOrder")?.value ??
      entry!.attributes.get("ZOrder")?.value ??
      "Background";
    (order === "Foreground" ? foreground : background).push(
      ...graphics.map(graphic => ({
        ...graphic,
        template: {
          id: id!,
          ...(entry!.attributes.get("Name")?.value
            ? { name: entry!.attributes.get("Name")!.value }
            : {})
        }
      }))
    );
  }
  return { background, foreground };
}
