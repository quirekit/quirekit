import type { InkRenderers } from "@quirekit/whiteboard-core";
import { prepareFonts } from "../model/text/font";
import { type WhiteboardPdf, WhiteboardError, type WhiteboardSceneRenderer } from "@quirekit/whiteboard";
import { area } from "../model/geometry";
import { validated } from "../model/scene";
import { paint } from "./paint";

import { imagesFor } from "./images";
export { imagesFor } from "./images";

/** @param owner - Explicit rendering document. @returns Independent, bounded PNG renderer.
 * @param inks - Optional brush renderers for this surface.
 * @param paperScope - PDF background for an explicitly requested single-page preview.
 * @param maxScale - Optional pixel density cap for network previews. Full exports keep their normal resolution.
 */
export function renderer(
  owner: Document,
  inks?: InkRenderers,
  maxScale = Infinity,
  paperScope?: { pdf: WhiteboardPdf; index: number }
): WhiteboardSceneRenderer {
  return async (input) => {
    const scene = validated(structuredClone(input));
    const pdf = paperScope?.pdf ?? scene.quirekitPages?.pdf;
    if (pdf) {
      const index = paperScope?.index ?? 0;
      const [{ paintMarks }, { paper }] = await Promise.all([import("../pdf/paint"), import("../pdf/raster")]);
      const ground = await paper(owner, pdf, index);
      const canvas = await paintMarks(owner, scene, pdf.pages[index]!, inks, ground, maxScale);
      return { scene, preview: { width: canvas.width, height: canvas.height, dataUrl: canvas.toDataURL("image/png") } };
    }
    const images = imagesFor(owner, scene);
    await prepareFonts(owner, scene.elements);
    await owner.fonts?.ready;
    try {
      await Promise.all([...images.values()].map((image) => image.decode()));
    } catch {
      throw new WhiteboardError("imageFormat", "白板图片无法解码");
    }
    const canvas = owner.createElement("canvas"),
      box = area(scene.elements);
    const w = box.width + 48,
      h = box.height + 48;
    const k = Math.min(maxScale, 3072 / Math.max(w, h), Math.max(2, Math.min(1440 / w, 920 / h)));
    const visible = scene.elements.some((item) => !item.isDeleted);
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
