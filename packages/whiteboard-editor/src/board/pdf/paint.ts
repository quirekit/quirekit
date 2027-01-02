import { whiteboardPdfSize, type WhiteboardPdfPage, type WhiteboardScene } from "@quirekit/whiteboard";
import type { InkRenderers } from "@quirekit/whiteboard-core";
import { prepareFonts } from "../model/text/font";
import { validated } from "../model/scene";
import { paint } from "../render/paint";
import { imagesFor } from "../render/images";

/** @param owner - Document used to decode local images and fonts. @param input - Page-local marks.
 * @param frame - Original visible bounds. @param inks - Enabled brushes. @param ground - Include only for image previews.
 * @param maxScale - Optional cap on preview pixels per PDF point.
 * @returns A bounded page raster with transparent margins for overlay export. */
export async function paintMarks(
  owner: Document,
  input: WhiteboardScene,
  frame: WhiteboardPdfPage,
  inks?: InkRenderers,
  ground?: HTMLCanvasElement,
  maxScale = Infinity
) {
  const scene = validated(input),
    images = imagesFor(owner, scene);
  await prepareFonts(owner, scene.elements);
  await Promise.all([...images.values()].map((i) => i.decode()));
  const size = whiteboardPdfSize(frame),
    k = Math.min(maxScale, 2, 3072 / Math.max(size.width, size.height));
  const canvas = owner.createElement("canvas");
  canvas.width = Math.max(1, Math.round(size.width * k));
  canvas.height = Math.max(1, Math.round(size.height * k));
  const ctx = canvas.getContext("2d")!;
  if (ground) ctx.drawImage(ground, 0, 0, canvas.width, canvas.height);
  ctx.setTransform(canvas.width / size.width, 0, 0, canvas.height / size.height, 0, 0);
  paint(ctx, scene.elements, { images, print: true, inks });
  return canvas;
}
/** @param owner - Current host. @param scene - Complete capture. @param inks - Active brush providers.
 * @param signal - Host lifetime. @returns New PDF for explicit local download. */
export async function annotated(owner: Document, scene: WhiteboardScene, inks?: InkRenderers, signal?: AbortSignal) {
  const { exportWhiteboardPdf } = await import("./file");
  return exportWhiteboardPdf(scene, async (page, frame) => {
    signal?.throwIfAborted();
    const canvas = await paintMarks(owner, page, frame, inks);
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((file) => (file ? resolve(file) : reject(Error("PNG"))), "image/png")
    );
    return new Uint8Array(await png.arrayBuffer());
  });
}
