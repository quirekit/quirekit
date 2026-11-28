import { resolveSourceLocation } from "../../preservation/archive";
import { OFDSourceError } from "../../preservation/error";
import type { OFDSourcePage } from "../../preservation/types";
import { sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SceneContext } from "../read/types";
import { sceneReference } from "../read/helpers";
import type { OFDSceneGraphic } from "../types";
import { readSealPicture } from "./picture";
import { projectSeal } from "./project";
import { readDigitalSignaturePicture } from "./digital";
import type { SealPicture } from "./types";

/**
 * Resolves signature references belonging to this document and page, independently of editable objects.
 * @param page - Physical page identity.
 * @param context - Shared read lifetime.
 * @returns Protected overlays in signing order.
 */
export function readPageSignatures(
  page: OFDSourcePage,
  context: SceneContext
): readonly OFDSceneGraphic[] {
  const graphics: OFDSceneGraphic[] = [];
  /**
   * @param error - Unsupported or damaged appearance evidence.
   */
  const report = (error: unknown): void => {
    context.diagnostics.push({
      pagePath: page.path,
      message: `签章外观：${error instanceof Error ? error.message : "无法解析。"}`
    });
  };

  try {
    const root = context.xml("OFD.xml");
    const body = sourceChildren(root, "DocBody").find(node => {
      const path = sourceChild(node, "DocRoot")?.text.trim();
      return path && resolveSourceLocation("OFD.xml", path) === page.documentPath;
    });
    const location = body && sourceChild(body, "Signatures")?.text.trim();

    if (!location) {
      return graphics;
    }

    const listPath = resolveSourceLocation("OFD.xml", location);
    const list = context.xml(listPath);

    if (list.localName !== "Signatures") {
      throw new OFDSourceError("签章列表根节点无效。");
    }

    const declarations = sourceChildren(list, "Signature");

    if (declarations.length > 128) {
      throw new OFDSourceError("签章数量超过预览上限。");
    }
    for (const declaration of declarations) {
      try {
        const path = resolveSourceLocation(
          listPath,
          declaration.attributes.get("BaseLoc")?.value ?? ""
        );
        const signature = context.xml(path);
        const info = sourceChild(signature, "SignedInfo");

        if (signature.localName !== "Signature" || !info) {
          throw new OFDSourceError("签章描述结构无效。");
        }

        const stamps = sourceChildren(info, "StampAnnot").filter(stamp => {
          try {
            return (
              sceneReference(stamp.attributes.get("PageRef")?.value) === sceneReference(page.id)
            );
          } catch (error) {
            report(error);
            return false;
          }
        });

        if (!stamps.length) {
          continue;
        }
        if (stamps.length > 128) {
          throw new OFDSourceError("签章外观数量超过预览上限。");
        }

        const seal = sourceChild(info, "Seal");
        const explicit = seal && sourceChild(seal, "BaseLoc")?.text.trim();
        const digital =
          declaration.attributes.get("Type")?.value === "Sign"
            ? readDigitalSignaturePicture(path, info, context)
            : undefined;
        const imagePath =
          digital?.path ??
          resolveSourceLocation(
            path,
            explicit || sourceChild(signature, "SignedValue")?.text.trim() || ""
          );
        const picture = digital?.picture ?? loadPicture(imagePath, !!explicit, context);

        for (const stamp of stamps) {
          try {
            if (++context.graphicCount > 100_000) {
              throw new OFDSourceError("图元超过预览数量上限。");
            }
            graphics.push(
              projectSeal(stamp, picture, imagePath, context, page.path, {
                signaturePath: path,
                id: stamp.attributes.get("ID")?.value ?? ""
              })
            );
          } catch (error) {
            report(error);
          }
        }
      } catch (error) {
        report(error);
      }
    }
  } catch (error) {
    report(error);
  }
  return Object.freeze(graphics);
}

/**
 * Reads and caches each signature payload while recording every page's asset dependency.
 * @param path - Package-local asset.
 * @param standalone - Explicit seal rather than SignedValue.
 * @param context - Shared scene owner.
 * @returns Decoded unverified appearance.
 */
function loadPicture(path: string, standalone: boolean, context: SceneContext): SealPicture {
  const bytes = context.readEntry(path);
  if (!bytes) {
    throw new OFDSourceError(`签章数据缺失 ${path}。`);
  }

  const key = JSON.stringify([path, standalone]);
  const cached = context.sealPictures.get(key);

  if (cached instanceof Error) {
    throw cached;
  }
  if (cached) {
    return cached;
  }
  if (context.sealPictures.size >= 64) {
    throw new OFDSourceError("签章资源超过预览数量上限。");
  }
  try {
    const picture = readSealPicture(bytes, standalone);
    const size = [...context.sealPictures.values()].reduce(
      (sum, item) => sum + (item instanceof Error ? 0 : item.data.length),
      picture.data.length
    );

    if (size > 32 * 1024 * 1024) {
      throw new OFDSourceError("签章图片超过预览总量上限。");
    }

    context.sealPictures.set(key, picture);
    return picture;
  } catch (error) {
    if (error instanceof Error) {
      context.sealPictures.set(key, error);
    }
    throw error;
  }
}
