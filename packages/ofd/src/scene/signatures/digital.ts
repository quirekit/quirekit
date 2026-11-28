import { resolveSourceLocation } from "../../preservation/archive";
import { OFDSourceError } from "../../preservation/error";
import { sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { SceneContext } from "../read/types";
import type { SealPicture } from "./types";

/**
 * Resolves QuireKit's protected image beside a SignedData description, with no page-content mutation.
 * @param signaturePath - Signature description path.
 * @param info - Standard SignedInfo element.
 * @param context - Scene read lifetime.
 * @returns Protected local appearance, if present.
 */
export function readDigitalSignaturePicture(
  signaturePath: string,
  info: SourceElement,
  context: SceneContext
): { readonly path: string; readonly picture: SealPicture } | undefined {
  const references = sourceChild(info, "References");
  const paths = new Set(
    references
      ? sourceChildren(references, "Reference").map(item =>
          resolveSourceLocation(signaturePath, item.attributes.get("FileRef")?.value ?? "")
        )
      : []
  );
  const directory = signaturePath.slice(0, signaturePath.lastIndexOf("/"));

  for (const format of ["png", "jpg"] as const) {
    const path = `${directory}/Appearance.${format}`;
    if (!paths.has(path)) {
      continue;
    }

    const data = context.readEntry(path);

    if (!data?.length || data.length > 20 * 1024 * 1024) {
      throw new OFDSourceError("数字签名外观图片缺失或超过大小上限。");
    }

    const key = JSON.stringify(["digital", path]);
    const cached = context.sealPictures.get(key);

    if (cached instanceof Error) {
      throw cached;
    }
    if (cached) {
      return { path, picture: cached };
    }

    const size = [...context.sealPictures.values()].reduce(
      (sum, item) => sum + (item instanceof Error ? 0 : item.data.length),
      data.length
    );

    if (context.sealPictures.size >= 64 || size > 32 * 1024 * 1024) {
      throw new OFDSourceError("签名外观超过预览总量上限。");
    }

    const picture = { format, data, width: 1, height: 1 };
    context.sealPictures.set(key, picture);
    return { path, picture };
  }
  return undefined;
}
