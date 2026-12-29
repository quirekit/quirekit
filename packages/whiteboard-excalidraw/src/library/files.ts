import { loadLibraryFromBlob, serializeLibraryAsJSON } from "@excalidraw/excalidraw";
import type { LibraryItems } from "@excalidraw/excalidraw/types";
import { maximumItems, maximumShapes, validateItems } from "./items";
import { maximumLibraryBytes } from "./storage";

/** @param file - Explicitly picked library from disk. @returns Validated items, with no partial writes on failure. */
export async function importItems(file: File): Promise<LibraryItems> {
  if (!file.size || file.size > maximumLibraryBytes) throw new Error("library");
  const raw = JSON.parse(await file.text());
  const entries = raw?.libraryItems ?? raw?.library;
  if (!Array.isArray(entries) || !entries.length || entries.length > maximumItems) throw new Error("library");
  for (const entry of entries) {
    const elements = entry?.elements ?? entry;
    if (!Array.isArray(elements) || !elements.length || elements.length > maximumShapes) throw new Error("library");
  }
  const restored = await loadLibraryFromBlob(file);
  if (restored.length !== entries.length || restored.some((item, i) =>
    item.elements.length !== (entries[i]?.elements ?? entries[i])?.length)) throw new Error("library");
  return validateItems(restored);
}

/** @param owner - Browser owning the download. @param items - Only the user's personal collection. */
export function exportItems(owner: Document, items: LibraryItems): void {
  const url = URL.createObjectURL(new Blob([serializeLibraryAsJSON(items)], { type: "application/json" }));
  const anchor = owner.createElement("a");
  anchor.href = url;
  anchor.download = "whiteboard.excalidrawlib";
  try { anchor.click(); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
