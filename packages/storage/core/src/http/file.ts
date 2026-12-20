import type { StorageEntry, StorageFile, StorageReadOptions } from "../contract/index.js";
import { StorageError, toStorageError } from "../errors.js";

/**
 * Reports progress and converts failures while content is being read.
 *
 * @param source - Original content.
 * @param entry - File the content belongs to.
 * @param options - Progress and cancellation.
 * @returns Content with the same bytes.
 */
function observe(source: ReadableStream<Uint8Array>, entry: StorageEntry, options: StorageReadOptions): ReadableStream<Uint8Array> {
  const reader = source.getReader();
  let loaded = 0;
  return new ReadableStream<Uint8Array>({
    pull: async controller => {
      try {
        const { done, value } = await reader.read();
        if (done) return controller.close();
        loaded += value.byteLength;
        options.onProgress?.(loaded, entry.size);
        controller.enqueue(value);
      } catch (cause) {
        controller.error(options.signal?.aborted
          ? new StorageError("aborted", "Reading was cancelled.", { path: entry.path, cause })
          : new StorageError("unreachable", "The connection ended before the file was complete.", { path: entry.path, cause }));
      }
    },
    cancel: reason => reader.cancel(reason)
  });
}

/**
 * Presents content as a storage file.
 *
 * @param source - Content, such as a response body.
 * @param entry - Information belonging to exactly this content.
 * @param options - Progress and cancellation.
 * @returns Storage file that can be consumed once.
 */
export function createStorageFile(source: ReadableStream<Uint8Array>, entry: StorageEntry, options: StorageReadOptions = {}): StorageFile {
  const content = observe(source, entry, options);
  return {
    entry,
    stream: () => content,
    bytes: async () => {
      try {
        return new Uint8Array(await new Response(content as ReadableStream<Uint8Array<ArrayBuffer>>).arrayBuffer());
      } catch (error) {
        throw toStorageError(error, entry.path);
      }
    }
  };
}

/**
 * Compares written data with content read back.
 *
 * @param data - Data that was written.
 * @param stored - Data read back.
 * @returns Whether every byte matches.
 */
export async function storageContentEquals(data: Uint8Array | Blob, stored: Uint8Array): Promise<boolean> {
  const size = data instanceof Blob ? data.size : data.byteLength;
  if (size !== stored.byteLength) return false;
  const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
  return bytes.every((byte, index) => byte === stored[index]);
}
