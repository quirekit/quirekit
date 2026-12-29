import { fileCard } from "../files/reference";
import { whiteboardRecord } from "@quirekit/whiteboard";
import { v4 as uuid } from "uuid";
import { validated } from "../model/scene";
import type { Item } from "../model/types";
import type { Board } from "../session";
import type { Asset } from "./types";

const key = "quirekit-whiteboard:library:v1";
const limit = 4 * 1024 * 1024;

/** @param elements - Proposed local material. @returns Whether the selection is portable without a file service or asset store. */
export function canCollect(elements: readonly Item[]): boolean {
  return elements.length > 0 && elements.length <= 500 && !elements.some(e => e.isDeleted || fileCard(e) || e.type === "image" || e.type === "embeddable");
}

/** @param elements - Reusable selection. @returns Local library entry. */
export function asset(elements: readonly Item[]): Asset {
  return { id: uuid(), elements, status: "unpublished", created: Date.now() };
}

/** @param data - Stored or explicitly imported entries. @returns Complete validated set or an atomic failure. */
function parse(data: unknown): Asset[] {
  if (!Array.isArray(data) || data.length > 200) throw new Error("library");
  const seen = new Set<string>();
  return data.map(value => {
    const entry = Array.isArray(value) ? asset(value) : value;
    if (
      !whiteboardRecord(entry) ||
      typeof entry.id !== "string" ||
      !entry.id ||
      seen.has(entry.id) ||
      !Array.isArray(entry.elements) ||
      !entry.elements.length ||
      entry.elements.length > 500 ||
      (entry.name != null && typeof entry.name !== "string")
    )
      throw new Error("library");
    const scene = validated({ type: "excalidraw", version: 2, source: "library", files: {}, appState: {}, elements: entry.elements });
    if (
      !canCollect(scene.elements) ||
      scene.elements.some(
        e =>
          (e.type === "text" && typeof e.text !== "string") ||
          (["arrow", "line", "freedraw"].includes(e.type) && !Array.isArray(e.points))
      )
    )
      throw new Error("library");
    seen.add(entry.id);
    return { ...entry, ...asset(scene.elements), id: entry.id, category:typeof entry.category==="string" ? entry.category.trim().slice(0,32) || undefined : undefined, created: typeof entry.created === "number" ? entry.created : Date.now() };
  });
}

/** @param board - Current mount. @returns Per-instance library with guarded atomic writes. */
export function libraryFor(board: Board) {
  let source: string | null = null,
    items: Asset[] = [],
    temporary = false;
  try {
    source = board.win.localStorage.getItem(key);
    if (source !== null) items = parse(JSON.parse(source));
  } catch {
    temporary = true;
  }
  /** @param entries - Proposed replacement. */
  function save(entries: Asset[]): void {
    const next = parse(entries),
      value = JSON.stringify(next);
    if (new Blob([value]).size > limit) throw new Error("library");
    if (!temporary) {
      const storage = board.win.localStorage;
      if (storage.getItem(key) !== source) throw new Error("conflict");
      storage.setItem(key, value);
      source = value;
    }
    items = next;
  }
  /** @param file - Explicitly picked native library. */
  async function load(file: File): Promise<void> {
    if (!file.size || file.size > limit) throw new Error("library");
    const raw = JSON.parse(await file.text());
    const added = parse(raw?.libraryItems ?? raw?.library);
    if (!added.length || board.readOnly || board.lifetime.signal.aborted) throw new Error("library");
    save([...items, ...added.filter(item => !items.some(prior => prior.id === item.id))]);
  }
  /** Download all portable entries as an exchange file. */
  function download(): void {
    const blob = new Blob([JSON.stringify({ type: "excalidrawlib", version: 2, source: "quirekit", libraryItems: items })], {
      type: "application/json"
    });
    const link = board.owner.createElement("a");
    link.download = "whiteboard.excalidrawlib";
    link.href = URL.createObjectURL(blob);
    link.click();
    board.win.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return {
    get items() {
      return items;
    },
    temporary,
    save,
    load,
    download
  };
}
