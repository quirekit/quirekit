import { Extension, type InkRenderer } from "@quirekit/whiteboard-core";
import type { Brush } from "../../board/model/types";
import { nibContacts } from "./contact";
import { nibEnvelope } from "./envelope";
import { layers } from "./layers";

const names = ["calligraphy", "watercolor", "fountain", "inkWash", "chalk", "crayon", "dry", "flat", "spray"] as const;
export type ArtisticBrush = typeof names[number];

/** @param brush - Known file identifier. @returns Stateless projection for one brush. */
function projection(brush: Brush): InkRenderer {
  if (brush === "inkWash" || brush === "fountain") {
    return { outline: (item, points, width) => nibEnvelope(nibContacts(item, points, width, brush)) };
  }
  return { layers: (item, points, width) => layers(item, brush, points, width) };
}

const renderers = new Map(names.map(name => [name, projection(name)]));

/** @param name - Desired brush. @returns An individual plug-in, requiring the freehand tool. */
export function artisticBrush(name: ArtisticBrush) {
  const renderer = renderers.get(name);
  if (!renderer) throw new Error("Unknown artistic brush: " + name);
  return Extension.create({
    name: "brush." + name, requires: ["tool.freedraw"],
    addInkRenderers: () => ({ [name]: renderer })
  });
}

export const ArtisticBrushes = Extension.create({
  name: "artisticBrushes",
  addExtensions: () => names.map(artisticBrush)
});
