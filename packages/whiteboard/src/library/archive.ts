import { whiteboardPageLimit } from "../pages";
import { readWhiteboardScene, whiteboardMaximumBytes, whiteboardRecord } from "../validation";
import type { WhiteboardScene } from "../types";
import { bookLimit, checkInfo, checkTitle, flatScene, header, measured, recordLimit, requireBook } from "./check";
import type { BookHeader, BookInput, BookPage, PagedBook, WhiteboardBook } from "./types";

// TextDecoder is available in both runtimes without pulling browser types into the document contract.
declare const TextDecoder: new (encoding: string, options: { fatal: boolean; ignoreBOM: boolean }) => {
  decode(input?: Uint8Array, options?: { stream: boolean }): string;
};

const kind = "quirekit-whiteboard-book";

/** @param title - Local display name. @param scene - Ordinary single-file source.
 * @returns A lossless projection including legacy page and collection metadata. */
export function migrateWhiteboardScene(title: string, scene: WhiteboardScene): WhiteboardBook {
  checkTitle(title);
  const { quirekitPages, ...cover } = readWhiteboardScene(scene);
  measured(JSON.stringify(scene));
  if (!quirekitPages) return { title, pages: [{ info: { id: "cover", title: "" }, scene }] };
  const { first, rest, ...collection } = quirekitPages;
  return { title, collection, pages: [{ info: first, scene: cover }, ...rest.map(({ scene, ...info }) => ({ scene, info }))] };
}

/** @param book - Complete visible book. @returns A valid legacy scene, or a capacity error without truncation. */
export function legacyWhiteboardScene(book: WhiteboardBook): WhiteboardScene {
  requireBook(book.pages.length > 0 && book.pages.length <= whiteboardPageLimit, "too-large");
  const first = book.pages[0]!;
  const seen = new Set<string>();
  let bytes = 0;
  for (const { info, scene } of book.pages) {
    checkInfo(info, seen);
    requireBook(!scene.quirekitPages);
    bytes += measured(JSON.stringify(scene));
    requireBook(bytes <= whiteboardMaximumBytes, "too-large");
  }
  const flat =
    !book.collection &&
    book.pages.length === 1 &&
    first.info.id === "cover" &&
    !first.info.title &&
    Object.keys(first.info).length === 2;
  const scene = flat
    ? first.scene
    : {
        ...first.scene,
        quirekitPages: {
          ...book.collection,
          version: 1,
          first: first.info,
          rest: book.pages.slice(1).map(({ info, scene }) => ({ ...info, scene }))
        }
      };
  measured(JSON.stringify(scene));
  return readWhiteboardScene(scene);
}

/** @param input - Materialized or demand-loaded originals.
 * @returns One UTF-8 JSON record per yield. Finish a temporary destination before replacing a previous export. */
export async function* encodeWhiteboardBook(input: WhiteboardBook | PagedBook): AsyncGenerator<string> {
  const count = "pages" in input ? input.pages.length : input.count;
  const info = header({ ...input, count });
  const line = JSON.stringify({ type: kind, version: 1, ...info }) + "\n";
  let bytes = measured(line),
    metadata = bytes;
  const seen = new Set<string>();
  yield line;
  for (let i = 0; i < count; i++) {
    const page = "pages" in input ? input.pages[i]! : await input.load(i);
    checkInfo(page.info, seen);
    metadata += measured(JSON.stringify(page.info));
    requireBook(metadata <= whiteboardMaximumBytes, "too-large");
    const data = JSON.stringify({ info: page.info, scene: flatScene(page.scene) }) + "\n";
    bytes += measured(data, recordLimit);
    requireBook(bytes <= bookLimit, "too-large");
    yield data;
  }
}

/** @param input - Untrusted byte stream. @returns Size-bounded records without accumulating the whole file. */
async function* records(input: BookInput): AsyncGenerator<unknown> {
  const reader = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  let parts: string[] = [],
    length = 0,
    total = 0;
  for await (const bytes of input) {
    total += bytes.length;
    requireBook(total <= bookLimit, "too-large");
    for (let i = 0; i < bytes.length; ) {
      const next = bytes.indexOf(10, i);
      const end = next < 0 ? bytes.length : next;
      length += end - i;
      requireBook(length < recordLimit, "too-large");
      parts.push(reader.decode(bytes.subarray(i, end), { stream: next < 0 }));
      if (next >= 0) {
        yield JSON.parse(parts.join(""));
        length = 0;
        parts = [];
      } else if (parts.length > 4096) parts = [parts.join("")];
      i = end + 1;
    }
  }
  if (length) yield JSON.parse(parts.join("") + reader.decode());
}

/** @param stream - File bytes. @param receive - Staging sink, published only after this function succeeds.
 * @returns File metadata, after checking every page and rejecting trailing records. */
export async function readWhiteboardBook(
  stream: BookInput,
  receive: (page: BookPage, index: number) => Promise<void>
): Promise<BookHeader> {
  let info: BookHeader | undefined;
  const seen = new Set<string>();
  let metadata = 0;
  for await (const value of records(stream)) {
    requireBook(whiteboardRecord(value));
    if (!info) {
      requireBook(value.type === kind && value.version === 1);
      info = header(value);
      metadata = measured(JSON.stringify(value));
      continue;
    }
    requireBook(seen.size < info.count);
    checkInfo(value.info, seen);
    metadata += measured(JSON.stringify(value.info));
    requireBook(metadata <= whiteboardMaximumBytes, "too-large");
    await receive({ info: value.info, scene: flatScene(value.scene) }, seen.size - 1);
  }
  requireBook(info && seen.size === info.count);
  return info;
}

/** @param stream - Complete public transfer. @returns All originals. For big imports use readWhiteboardBook instead. */
export async function decodeWhiteboardBook(stream: BookInput): Promise<WhiteboardBook> {
  const pages: BookPage[] = [];
  const { title, collection } = await readWhiteboardBook(stream, async (page) => {
    pages.push(page);
  });
  return { title, pages, ...(collection ? { collection } : {}) };
}
