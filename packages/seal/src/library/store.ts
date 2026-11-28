import { activeSealBinding } from "./item";
import type { SealLibraryItem, SealLibraryStore } from "./types";

/** @param bytes - Bytes. @returns Base64. */
function encode(bytes: Uint8Array): string {
  let text = "";
  for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(text);
}

/** @param text - Serialized library. @returns Decoded items, rejecting damaged records before a write can replace them. */
function decode(text: string): SealLibraryItem[] {
  const stored = JSON.parse(text) as (Omit<SealLibraryItem, "png"> & { png: string })[];
  if (!Array.isArray(stored)) throw new Error("签名与印章库的数据格式无效。");
  return stored.map(item => {
    if (!item || typeof item.id !== "string" || typeof item.name !== "string" || !["seal", "signature"].includes(item.kind)
      || typeof item.png !== "string" || !item.source || !Number.isFinite(item.size?.width) || !Number.isFinite(item.size?.height)
      || item.size.width <= 0 || item.size.height <= 0) throw new Error("签名与印章库包含无法读取的项目。");
    return { ...item, png: Uint8Array.from(atob(item.png), character => character.charCodeAt(0)) };
  });
}

/**
 * Stores a browser-local library, reading fresh data for each operation and serializing writes through Web Locks when available.
 * Persistence errors reject the operation so the host can keep the creation form open.
 * @param storage - Web Storage, or undefined for a session-only store.
 * @param key - Host-owned storage key.
 * @returns Library store.
 */
export function createBrowserSealLibraryStore(storage: Storage | undefined, key = "quirekit:seal-library"): SealLibraryStore {
  let memory: SealLibraryItem[] = [];
  /** @returns The latest stored snapshot. */
  const read = (): SealLibraryItem[] => storage ? decode(storage.getItem(key) ?? "[]") : structuredClone(memory);
  /** @param update - Atomic item transformation. */
  const change = async (update: (items: SealLibraryItem[]) => SealLibraryItem[]): Promise<void> => {
    /** Commits storage before publishing the in-memory snapshot. */
    const commit = (): void => {
      const items = update(read());
      storage?.setItem(key, JSON.stringify(items.map(item => ({ ...item, png: encode(item.png) }))));
      memory = structuredClone(items);
    };
    const locks = globalThis.navigator?.locks;
    if (storage && locks) await locks.request(`quirekit-seal-library:${key}`, commit);
    else commit();
  };
  return {
    persistence: storage ? "persistent" : "session",
    async list() { return read(); },
    async save(item) {
      const { binding, ...appearance } = structuredClone(item);
      const active = activeSealBinding(item);
      const saved: SealLibraryItem = { ...appearance, ...(active ? { binding: active } : {}) };
      await change(items => [saved, ...items.filter(entry => entry.id !== item.id)]);
    },
    async remove(id) { await change(items => items.filter(entry => entry.id !== id)); },
    async update(id, transform) {
      await change(items => {
        const next = transform(items.find(item => item.id === id));
        if (!next) return items;
        const { binding, ...appearance } = next, active = activeSealBinding(next);
        return [{ ...appearance, ...(active ? { binding: active } : {}) }, ...items.filter(item => item.id !== id)];
      });
    }
  };
}
