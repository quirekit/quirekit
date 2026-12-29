import type { LibraryItems } from "@excalidraw/excalidraw/types";
import { validateItems } from "./items";

const libraryKey = "quirekit-whiteboard:library:v1";
/** Maximum serialized library file accepted by the local picker. */
export const maximumLibraryBytes = 4 * 1024 * 1024;

/**
 * Load only items explicitly added to this browser's library. Do not overwrite an unreadable or newer copy.
 * @param owner - Mount document, possibly in a restricted WebView.
 * @returns A snapshot and a guarded writer. Unavailable storage only affects persistence.
 */
export function openLibrary(owner: Document) {
  let saved: string | null = null, items: LibraryItems = [], temporary = false;
  try {
    saved = owner.defaultView!.localStorage.getItem(libraryKey);
    if (saved !== null) {
      if (new Blob([saved]).size > maximumLibraryBytes) throw new Error("library");
      items = validateItems(JSON.parse(saved));
    }
  } catch { temporary = true; }
  return {
    items, temporary,
    /** @param next - Explicit user action. @returns Whether the browser retained this version. */
    write(next: LibraryItems): boolean {
      if (temporary) return false;
      try {
        const storage = owner.defaultView!.localStorage;
        const data = JSON.stringify(next);
        if (new Blob([data]).size > maximumLibraryBytes || storage.getItem(libraryKey) !== saved) return false;
        storage.setItem(libraryKey, data);
        saved = data;
        return true;
      } catch { return false; }
    }
  };
}
