import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Scene } from "../model/types";

/** @param owner - Mount document. @param scene - Validated data. @returns An isolated map containing only local image resources. */
export function imagesFor(owner: Document, scene: Scene): Map<string, HTMLImageElement> {
  const images = new Map<string, HTMLImageElement>();
  for (const item of scene.elements) {
    if (item.isDeleted || item.type !== "image" || typeof item.fileId !== "string" || images.has(item.fileId)) continue;
    const file = scene.files[item.fileId];
    if (!whiteboardRecord(file) || typeof file.dataURL !== "string") continue;
    const image = owner.createElement("img");
    image.src = file.dataURL;
    images.set(item.fileId, image);
  }
  return images;
}
