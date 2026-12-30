import { whiteboardMaximumBytes } from "../validation";
import { flatScene, measured, requireBook } from "./check";
import type { BookRef, BookPage, Leaf, WhiteboardBookStore } from "./types";

/** @param raw - Immutable local data. @returns A non-cryptographic checksum to detect damaged records. */
function checksum(raw: string): number {
  let value = 2166136261;
  for (let i = 0; i < raw.length; i++) value = Math.imul(value ^ raw.charCodeAt(i), 16777619);
  return value >>> 0;
}

/** @param store - Account driver. @param id - Book ID. @param ref - Page or image locator.
 * @returns Validated UTF-8 content, never substituted by a blank object. */
async function read(store: WhiteboardBookStore, id: string, ref: BookRef): Promise<string> {
  const raw = await store.get(id, ref.key);
  requireBook(raw !== undefined && ref.bytes === measured(raw) && checksum(raw) === ref.check, "damaged");
  return raw;
}

/** @param store - Local driver. @param id - Local file. @param leaf - Selected version, in native paint order.
 * @returns A single original with its own file table, never neighboring pages. */
export async function loadPage(store: WhiteboardBookStore, id: string, leaf: Leaf): Promise<BookPage> {
  const scene = JSON.parse(await read(store, id, leaf.body));
  requireBook(!Object.keys(scene.files).length);
  const files = [];
  for (const image of leaf.images) files.push([image.name, JSON.parse(await read(store, id, image.ref))]);
  return { info: leaf.info, scene: flatScene({ ...scene, files: Object.fromEntries(files) }) };
}

/** @param store - Local driver. @param id - Book ID. @param writes - Queued immutable content.
 * @param page - Validated flat page. @param previous - Last known page.
 * @returns Content references. Reusing an unchanged image never adds its bytes to the write transaction. */
export async function stagePage(
  store: WhiteboardBookStore,
  id: string,
  writes: Map<string, string>,
  page: BookPage,
  previous?: Leaf
): Promise<Leaf> {
  const { files, ...rest } = flatScene(page.scene);
  /** @param value - Complete source record. @param before - Same part in the preceding revision. @returns Reference for publication. */
  async function put(value: unknown, before?: BookRef): Promise<BookRef> {
    const raw = JSON.stringify(value),
      bytes = measured(raw, whiteboardMaximumBytes),
      check = checksum(raw);
    if (before && before.bytes === bytes && before.check === check && (await read(store, id, before)) === raw) return before;
    const key = store.allocate();
    writes.set(key, raw);
    return { key, bytes, check };
  }
  const prior = new Map(previous?.images.map((image) => [image.name, image.ref]));
  const images = [];
  const body = await put({ ...rest, files: {} }, previous?.body);
  let same = previous && previous.body === body && prior.size === Object.keys(files).length;
  for (const [name, file] of Object.entries(files)) {
    const ref = await put(file, prior.get(name));
    same = same && ref === prior.get(name);
    images.push({ name, ref });
  }
  return { info: page.info, body, images, stamp: same ? previous!.stamp : store.allocate() };
}
