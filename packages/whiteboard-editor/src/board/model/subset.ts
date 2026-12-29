import { WhiteboardError } from "@quirekit/whiteboard";
import { duplicate } from "./objects";
import { updateScene } from "./scene";
import type { Item, Scene } from "./types";

/**
 * @param scene - Flat active page, without sibling pages.
 * @param selection - Expanded placements, omitted to keep the whole visible page.
 * @returns A standalone source with only the image files required by these objects.
 */
export function scopedScene(scene: Scene, selection?: readonly Item[]): Scene {
  if (selection && !selection.length) throw new WhiteboardError("emptySelection", "请先选择要插入的图形");
  const elements = (selection ?? scene.elements).filter(item => !item.isDeleted);
  const needed = new Set(elements.filter(item => item.type === "image").map(item => item.fileId));
  const files = Object.fromEntries(Object.entries(scene.files).filter(([key]) => needed.has(key)));
  const color = scene.appState.viewBackgroundColor;
  const base: Scene = {
    type: "excalidraw",
    version: 2,
    source: "quirekit",
    files,
    elements: [],
    appState: typeof color === "string" ? { viewBackgroundColor: color } : {}
  };
  // Detached selections must not point back to labels, frames or arrow targets outside the selection.
  return selection ? updateScene(base, duplicate(elements, { x: 0, y: 0 })) : { ...base, elements };
}
