import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI, LibraryItem, LibraryItems } from "@excalidraw/excalidraw/types";
import { v4 as uuid } from "uuid";
import { readWhiteboardScene } from "@quirekit/whiteboard";

/** Selection, import and local storage use the same native-library constraints. */
export const maximumItems = 200;
/** A single insert must stay bounded even in a compact, highly repetitive library file. */
export const maximumShapes = 500;
const unsupported = new Set(["iframe", "embeddable", "image", "selection"]);

/** @param element - Restored or locally persisted item. @returns Whether previews and insertion can use its native fields. */
function usable(element: ExcalidrawElement): boolean {
  if (element.isDeleted || unsupported.has(element.type) || !Array.isArray(element.groupIds)
    || (element.boundElements != null && !Array.isArray(element.boundElements))) return false;
  if (element.type === "text") return typeof element.text === "string";
  if (element.type === "line" || element.type === "arrow" || element.type === "freedraw") return Array.isArray(element.points);
  return true;
}

/**
 * @param items - Native library candidates restored from a file, browser or a local selection.
 * @returns A detached, portable collection without native optional fields set to undefined.
 */
export function validateItems(items: LibraryItems): LibraryItems {
  if (!Array.isArray(items) || items.length > maximumItems || new Set(items.map(item => item.id)).size !== items.length) throw new Error("library");
  const portable: LibraryItems = JSON.parse(JSON.stringify(items));
  for (const { id, elements, name } of portable) {
    if (!id || typeof id !== "string" || (name != null && typeof name !== "string") || !elements.length
      || elements.length > maximumShapes || !elements.every(usable)) throw new Error("library");
    readWhiteboardScene({ type: "excalidraw", source: "library", version: 2, files: {}, appState: {}, elements });
  }
  return portable;
}

/**
 * @param api - The active scene and its selection.
 * @returns One independent, portable item with any bound text and frame contents.
 */
export function selectionItem(api: ExcalidrawImperativeAPI): LibraryItem | undefined {
  const { selectedElementIds: selected } = api.getAppState();
  const elements = api.getSceneElements();
  const ids = new Set(elements.filter(item => selected[item.id] || (item.frameId && selected[item.frameId])).map(item => item.id));
  const picked = elements.filter(item => ids.has(item.id) || (item.type === "text" && item.containerId && ids.has(item.containerId)));
  if (!picked.length) return;
  return { id: uuid(), status: "unpublished", created: Date.now(), elements: picked };
}

/** @param item - User item. @param fallback - Localized name for anonymous artwork. @returns Searchable short label. */
export function itemLabel(item: { name?: string; elements: readonly ExcalidrawElement[] }, fallback: string): string {
  const text = item.elements.find(element => element.type === "text");
  return (item.name?.trim() || (text?.type === "text" && text.text.trim()) || fallback).slice(0, 64);
}
