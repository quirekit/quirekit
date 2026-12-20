import { sealAppearanceFingerprint } from "./item";
import type { SealBindResult, SealLibraryItem, SealLibraryStore } from "./types";

/**
 * @param library - Host storage.
 * @param id - Item identity.
 * @param change - Synchronous update of the latest item.
 */
async function updateItem(
  library: SealLibraryStore,
  id: string,
  change: (item: SealLibraryItem | undefined) => SealLibraryItem | undefined
): Promise<void> {
  if (library.update) {
    await library.update(id, change);
    return;
  }
  const next = change((await library.list()).find(item => item.id === id));
  if (next) await library.save(next);
}

/**
 * Asks a signing system to bind one saved appearance, then writes the binding back only while that same appearance still
 * exists, so an appearance edited during the request is never marked signable.
 * @param library - Host storage.
 * @param id - Stable library identity.
 * @param source - Identity of the signing system, recorded on the binding.
 * @param request - The system's binding request for the item.
 * @returns The system's outcome, with a completed binding saved on the original item.
 */
export async function bindSealLibraryItem(
  library: SealLibraryStore,
  id: string,
  source: string,
  request: (item: SealLibraryItem) => Promise<SealBindResult>
): Promise<SealBindResult> {
  const item = (await library.list()).find(entry => entry.id === id);
  if (!item) throw new Error("签名或印章已删除，请重新选择。");
  const appearance = sealAppearanceFingerprint(item);
  const result = await request(item);
  if (result.status !== "bound") return result;
  await updateItem(library, id, current => {
    if (!current || current.kind !== item.kind || sealAppearanceFingerprint(current) !== appearance)
      throw new Error("绑定期间图样已修改或删除，请为当前图样重新绑定。");
    return { ...current, binding: { ...result.binding, source, appearance } };
  });
  return result;
}

/**
 * @param library - Host storage.
 * @param id - Library identity whose binding is removed; its appearance stays.
 */
export async function unbindSealLibraryItem(library: SealLibraryStore, id: string): Promise<void> {
  await updateItem(library, id, item => {
    if (!item) return;
    const { binding, ...unbound } = item;
    return unbound;
  });
}
