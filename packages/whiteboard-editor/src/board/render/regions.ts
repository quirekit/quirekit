import type { InkRenderers } from "@quirekit/whiteboard-core";
import type { Box, Scene } from "../model/types";
import { WhiteboardError, type WhiteboardScene } from "@quirekit/whiteboard";
import { zipSync } from "fflate";
import { orderedRegions } from "../model/regions";
import { validated } from "../model/scene";
import { paint } from "./paint";
import { imagesFor } from "./snapshot";

/** @param canvas - Reusable bounded raster. @returns A lossless image encoded off the immediate interaction path. */
function png(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) :
    reject(new WhiteboardError("imageFormat", "无法生成分区图片")), "image/png"));
}

/**
 * @param owner - Host document.
 * @param source - Same snapshot that generated the overview.
 * @param overview - Ordinary current-page download.
 * @param signal - Workspace lifetime.
 * @returns One original PNG, or a single archive to avoid browser multi-download prompts.
 * @param inks - Optional brush renderers for this surface.
 */
export async function exportImages(owner: Document, source: WhiteboardScene, overview: Blob, signal?: AbortSignal, inks?: InkRenderers) {
  const scene = validated(source), regions = orderedRegions(scene.elements);
  if (!regions.length) return { blob: overview, suffix: ".png" };
  const images = imagesFor(owner, scene);
  await Promise.all([...images.values()].map(image => image.decode()));
  const canvas = owner.createElement("canvas");
  const files: Record<string, Uint8Array> = { "00-overview.png": new Uint8Array(await overview.arrayBuffer()) };
  const digits = Math.max(2, String(regions.length).length);
  let bytes = overview.size;
  try {
    for (const [i, region] of regions.entries()) {
      signal?.throwIfAborted();
      const { width, height } = region;
      const k = Math.min(2, 3072 / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * k));
      canvas.height = Math.max(1, Math.round(height * k));
      drawCard(canvas, scene, images, region, Number(region.angle ?? 0), inks);
      const blob = await png(canvas);
      bytes += blob.size;
      if (bytes > 128 * 1024 * 1024) throw new WhiteboardError("exportTooLarge", "分区图片总大小超过 128 MB");
      files[String(i + 1).padStart(digits, "0") + ".png"] = new Uint8Array(await blob.arrayBuffer());
    }
    signal?.throwIfAborted();
    return { blob: new Blob([new Uint8Array(zipSync(files, { level: 0 }))], { type: "application/zip" }), suffix: ".zip" };
  } finally {
    canvas.width = canvas.height = 0;
  }
}

/** @param canvas - Fresh raster sized to the target rectangle. @param scene - Local page.
 * @param images - Locally decoded resources. @param region - Scene extent. @param angle - Rotation in radians.
 * @param inks - Optional brush renderers for this surface.
 */
export function drawCard(canvas: HTMLCanvasElement, scene: Scene, images: Map<string, HTMLImageElement>, region: Box, angle: number, inks?: InkRenderers): void {
  const {x, y, width, height} = region;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillStyle = String(scene.appState.viewBackgroundColor ?? "#fff");
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Project the scene into the card's local rectangle. Canvas bounds clip crossing ink
  // without selecting, reparenting or dropping items that only partially overlap.
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(canvas.width / width, canvas.height / height);
  ctx.rotate(-Number(angle ?? 0));
  ctx.translate(-x - width / 2, -y - height / 2);
  paint(ctx, scene.elements, { images, print: true, inks });
}
