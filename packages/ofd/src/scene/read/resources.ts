import { resolveSourceLocation } from "../../preservation/archive";
import { OFDSourceError } from "../../preservation/error";
import { ofdNamespace, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import { sceneReference } from "./helpers";
import type { SceneContext, SceneResources } from "./types";

/**
 * Resolves document and page resource dictionaries for a scene.
 * @param context - Current scene read.
 * @param document - Document root.
 * @param documentPath - Document package path.
 * @param page - Page root.
 * @param pagePath - Page package path.
 * @returns Resource declarations with independent asset bytes.
 */
export function readSceneResources(
  context: SceneContext,
  document: SourceElement,
  documentPath: string,
  page: SourceElement,
  pagePath: string
): SceneResources {
  const result = emptyResources();
  const common = sourceChild(document, "CommonData");
  const locations = [
    ...(common
      ? [...sourceChildren(common, "PublicRes"), ...sourceChildren(common, "DocumentRes")].map(
          node => resolveSourceLocation(documentPath, node.text.trim())
        )
      : []),
    ...sourceChildren(page, "PageRes").map(node =>
      resolveSourceLocation(pagePath, node.text.trim())
    )
  ];

  for (const path of new Set(locations)) {
    let resources = context.resources.get(path);
    // A declared resource file the package lacks leaves what it would declare unresolved; each user reports that itself.
    if (!resources && !context.readEntry(path)) {
      context.diagnostics.push(
        Object.freeze({
          pagePath,
          message: `资源文件 ${path} 缺失，引用它的字体和图片等无法解析。`
        })
      );
      context.resources.set(path, (resources = emptyResources()));
    }
    if (!resources) {
      resources = readResourceFile(context, path);
      context.resources.set(path, resources);
    }
    for (const name of ["fonts", "images", "media", "composites", "drawParams", "colorSpaces"] as const) {
      const target = result[name] as Map<string, unknown>;
      for (const [key, value] of resources[name]) {
        if (target.has(key) || (name === "media" && result.images.has(key)) || (name === "images" && result.media.has(key))) {
          throw new OFDSourceError(`资源标识重复 ${key}。`);
        }
        target.set(key, value);
      }
    }
  }

  const defaultReference = common && sourceChild(common, "DefaultCS")?.text.trim();

  if (defaultReference) {
    const defaultColorSpace = result.colorSpaces.get(sceneReference(defaultReference));
    if (!defaultColorSpace) {
      throw new OFDSourceError("默认颜色空间资源缺失。");
    }
    return { ...result, defaultColorSpace };
  }
  return result;
}

/**
 * Creates resource maps for one isolated page scope.
 * @returns Empty resource dictionaries.
 */
function emptyResources(): SceneResources {
  return {
    fonts: new Map(),
    images: new Map(),
    media: new Map(),
    composites: new Map(),
    drawParams: new Map(),
    colorSpaces: new Map()
  };
}

/**
 * Reads one resource file while resolving assets relative to Res/BaseLoc.
 * @param context - Current source read.
 * @param path - Resource XML package path.
 * @returns Resolved declarations.
 */
function readResourceFile(context: SceneContext, path: string): SceneResources {
  const root = context.xml(path);
  if (root.localName !== "Res") {
    throw new OFDSourceError(`资源根节点无效 ${path}。`);
  }

  const result = emptyResources();
  const seen = new Set<string>();
  const base = resolveSourceLocation(
    path,
    `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`
  );

  for (const collection of root.children) {
    if (collection.namespace !== ofdNamespace) {
      continue;
    }
    for (const node of collection.children) {
      if (node.namespace !== ofdNamespace) {
        continue;
      }

      const id = sceneReference(node.attributes.get("ID")?.value);

      if (seen.has(id)) {
        throw new OFDSourceError(`资源标识重复 ${id}。`);
      }

      seen.add(id);

      switch (node.localName) {
        case "Font": {
          const location = sourceChild(node, "FontFile")?.text.trim();
          const data = location
            ? context.readEntry(resolveSourceLocation(base, location))
            : undefined;
          // A missing font file leaves the text to a host font instead of failing every page that uses these resources.
          const family = node.attributes.get("FamilyName")?.value;
          const serif = node.attributes.get("Serif")?.value;
          result.fonts.set(
            id,
            Object.freeze({
              id: `${path}#${id}`,
              name: node.attributes.get("FontName")?.value ?? "sans-serif",
              ...(data ? { data } : {}),
              ...(family ? { family } : {}),
              ...(serif === "true" || serif === "1" ? { serif: true } : {}),
              ...(location && !data ? { missingFile: location } : {})
            })
          );
          break;
        }
        case "MultiMedia": {
          const location = sourceChild(node, "MediaFile")?.text.trim();
          const type = node.attributes.get("Type")?.value;
          if (type === "Audio" || type === "Video") {
            if (!location || sourceChildren(node, "MediaFile").length !== 1) break;
            const format = node.attributes.get("Format")?.value;
            // Invalid playback references are diagnosed at their actions. Never let a broken
            // sound or movie prevent drawing the rest of the page, including its poster.
            try {
              result.media.set(id, { type, path: resolveSourceLocation(base, location), ...(format && { format }) });
            } catch (error) {
              if (!(error instanceof OFDSourceError)) throw error;
            }
          } else if (location) {
            result.images.set(id, resolveSourceLocation(base, location));
          }
          break;
        }
        case "CompositeGraphicUnit":
          result.composites.set(id, node);
          break;
        case "DrawParam":
          result.drawParams.set(id, node);
          break;
        case "ColorSpace":
          result.colorSpaces.set(id, node);
          break;
      }
    }
  }
  return result;
}
