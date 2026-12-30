import type { InkRenderers } from "@quirekit/whiteboard-core";
import { prepareFonts } from "../model/text/font";
import { whiteboardRecord, WhiteboardError, type WhiteboardSceneRenderer } from "@quirekit/whiteboard";
import { area } from "../model/geometry";
import { validated } from "../model/scene";
import type { Scene } from "../model/types";
import { paint } from "./paint";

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

/** @param owner - Explicit rendering document. @returns Independent, bounded PNG renderer.
 * @param inks - Optional brush renderers for this surface.
 * @param maxScale - Optional pixel density cap for network previews. Full exports keep their normal resolution.
 */
export function renderer(owner: Document, inks?: InkRenderers, maxScale = Infinity): WhiteboardSceneRenderer {
  return async input => {
    const scene = validated(structuredClone(input)),
      images = imagesFor(owner, scene);
    await prepareFonts(owner,scene.elements);
    await owner.fonts?.ready;
    try {
      await Promise.all([...images.values()].map(image => image.decode()));
    } catch {
      throw new WhiteboardError("imageFormat", "白板图片无法解码");
    }
    const canvas = owner.createElement("canvas"),
      box = area(scene.elements);
    const w = box.width + 48,
      h = box.height + 48;
    const k = Math.min(maxScale, 3072 / Math.max(w, h), Math.max(2, Math.min(1440 / w, 920 / h)));
    const visible = scene.elements.some(item => !item.isDeleted);
    canvas.width = visible ? Math.min(3072, Math.ceil(w * k)) : 720;
    canvas.height = visible ? Math.min(3072, Math.ceil(h * k)) : 420;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillStyle = String(scene.appState.viewBackgroundColor ?? "#ffffff");
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, (24 - box.x) * k, (24 - box.y) * k);
    paint(ctx, scene.elements, { images, print: true, inks });
    return { scene, preview: { width: canvas.width, height: canvas.height, dataUrl: canvas.toDataURL("image/png") } };
  };
}
