import type { InkRenderers } from "@quirekit/whiteboard-core";
import { whiteboardWebAddress, whiteboardWindowNote } from "@quirekit/whiteboard";
import { area, boxOf, center, rawBounds } from "../../model/geometry";
import { imageSource } from "../../model/crop";
import { isRegion } from "../../model/regions";
import { textFont } from "../../model/text/font";
import type { Item, Scene } from "../../model/types";
import { captionIndex } from "../paint";
import { imagesFor } from "../snapshot";
import { contours, inkMask, inkPath } from "../../model/mask";
import { solidInk } from "../mask";
import { paint } from "../paint";
import { add, geometry } from "./geometry";

/** @param group - Scene layer. @param item - Image placement. @param image - Decoded source. */
function raster(group: Element, item: Item, image: HTMLImageElement): void {
  const region = imageSource(item, image.naturalWidth, image.naturalHeight);
  if (!region) return;
  // Encode only retained pixels. An SVG clip over the source would disclose discarded pixels.
  let href = image.src;
  if (item.crop) {
    const canvas = group.ownerDocument.createElement("canvas"),
      k = Math.min(1, 4096 / Math.max(region.width, region.height));
    canvas.width = Math.max(1, Math.round(region.width * k));
    canvas.height = Math.max(1, Math.round(region.height * k));
    canvas.getContext("2d")!.drawImage(image, region.x, region.y, region.width, region.height, 0, 0, canvas.width, canvas.height);
    href = canvas.toDataURL();
  }
  const p = center(item);
  const [sx, sy] = Array.isArray(item.scale) ? item.scale : [1, 1];
  add(group, "image", {
    href,
    preserveAspectRatio: "none",
    x: -item.width / 2,
    y: -item.height / 2,
    width: item.width,
    height: item.height,
    transform: `translate(${p.x} ${p.y}) scale(${Number(sx) < 0 ? -1 : 1} ${Number(sy) < 0 ? -1 : 1})`
  });
}

/** @param group - Rotated SVG parent. @param item - Visible ink fragment. @param stroke - Resolved safe color.
 * @param inks - Optional brush renderers for this surface.
 */
function fragment(group: Element, item: Item, stroke: string, inks?: InkRenderers): void {
  if (solidInk(item)) {
    add(group, "path", { d: inkPath(contours(item)), "fill-rule": "evenodd", fill: stroke });
    return;
  }
  // A clip over SVG brush paths would expose deleted handwriting in the static file.
  const canvas = group.ownerDocument.createElement("canvas");
  const k = Math.min(3, 4096 / Math.max(item.width, item.height));
  canvas.width = Math.max(1, Math.ceil(item.width * k));
  canvas.height = Math.max(1, Math.ceil(item.height * k));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / item.width, canvas.height / item.height);
  ctx.translate(-item.x, -item.y);
  paint(ctx, [{ ...item, angle: 0, opacity: 100 }], { inks });
  add(group, "image", { x: item.x, y: item.y, width: item.width, height: item.height, preserveAspectRatio: "none", href: canvas.toDataURL() });
}

/** @param group - Text layer. @param item - Native label. @param fill - Ink color. */
function lettering(group: Element, item: Item, fill: string): void {
  const size = Number(item.fontSize ?? 20),
    height = size * Number(item.lineHeight ?? 1.25);
  const align = item.textAlign === "center" ? 0.5 : item.textAlign === "right" ? 1 : 0;
  const text = add(group, "text", {
    fill,
    "text-anchor": align === 0.5 ? "middle" : align ? "end" : "start",
    "font-family": textFont(item),
    "font-size": size,
    "font-weight": 500,
    "dominant-baseline": "central",
    "white-space": "pre"
  });
  String(item.text ?? "")
    .split("\n")
    .forEach((line, i) => {
      add(text, "tspan", { x: item.x + item.width * align, y: item.y + (i + 0.5) * height }).textContent = line;
    });
}

/** @param owner - Board document. @param scene - Validated page or independent selection. @returns Static SVG, with no executable webpage or external references.
 * @param inks - Optional brush renderers for this surface.
 */
export async function vectorScene(owner: Document, scene: Scene, inks?: InkRenderers): Promise<string> {
  const images = imagesFor(owner, scene),
    captions = captionIndex(scene.elements);
  await Promise.all([...images.values()].map((image) => image.decode()));
  const box = area(scene.elements),
    width = box.width + 48,
    height = box.height + 48;
  const svg = owner.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", [box.x - 24, box.y - 24, width, height].join(" "));
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  const ctx = owner.createElement("canvas").getContext("2d")!;
  /** @param value - Untrusted exchange color. @param fallback - Default paint. @returns Normalized solid color, never a URL. */
  function color(value: unknown, fallback = "transparent"): string {
    ctx.fillStyle = fallback;
    if (typeof value === "string") ctx.fillStyle = value;
    return ctx.fillStyle;
  }
  add(svg, "rect", { x: box.x - 24, y: box.y - 24, width, height, fill: color(scene.appState.viewBackgroundColor, "#fff") });
  for (const [index, item] of scene.elements.entries()) {
    if (item.isDeleted || isRegion(item)) continue;
    const p = center(rawBounds(item)),
      caption = captions.get(item.id);
    const layer = add(svg, "g", { opacity: Number(item.opacity ?? 100) / 100 });
    if (caption?.text && (item.type === "line" || item.type === "arrow")) {
      const b = boxOf(caption),
        clip = add(svg, "clipPath", { id: "label" + index });
      add(clip, "path", {
        "clip-rule": "evenodd",
        d: `M${box.x - 24} ${box.y - 24}h${width}v${height}h${-width}ZM${b.x - 4} ${b.y - 2}h${b.width + 8}v${b.height + 4}h${
          -b.width - 8
        }Z`
      });
      layer.setAttribute("clip-path", "url(#label" + index + ")");
    }
    const group = add(layer, "g", { transform: `rotate(${(Number(item.angle ?? 0) * 180) / Math.PI} ${p.x} ${p.y})` });
    const stroke = color(item.strokeColor, "#263750");
    if (item.type === "text") lettering(group, item, stroke);
    else if (inkMask(item)) fragment(group, item, stroke, inks);
    else if (item.type === "image") raster(group, item, images.get(String(item.fileId))!);
    else {
      geometry(group, item, stroke, color(item.backgroundColor), index, inks);
      if (item.type === "embeddable")
        add(group, "text", { x: p.x, y: p.y, "text-anchor": "middle" }).textContent = whiteboardWebAddress(item.link)?.host ?? "";
      if (item.type === "frame" && item.name)
        add(group, "text", { x: item.x, y: item.y - 6, fill: "#78869e", "font-size": 14 }).textContent = String(item.name);
      if (whiteboardWindowNote(item)) {
        const k = Math.min(1, item.width / 120, item.height / 96);
        ["#ff6059", "#ffbd44", "#29c840"].forEach((fill, i) =>
          add(group, "circle", { cx: item.x + (16 + i * 18) * k, cy: item.y + 16 * k, r: k * 5.5, fill })
        );
      }
    }
  }
  return new XMLSerializer().serializeToString(svg);
}
