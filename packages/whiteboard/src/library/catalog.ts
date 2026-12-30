import { whiteboardMaximumBytes } from "../validation";
import { bookLimit, checkInfo, header, measured, requireBook } from "./check";
import type { BookRef, BookSnapshot, Head, WhiteboardBookEntry } from "./types";

/** @param value - Host-issued object key. */
export function key(value: string): void {
  requireBook(
    typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(value)
  );
}

/** @param ref - Immutable reference. @returns Size checked before dereferencing. */
function size(ref: BookRef): number {
  key(ref.key);
  requireBook(
    Number.isSafeInteger(ref.bytes) &&
      ref.bytes > 0 &&
      ref.bytes <= whiteboardMaximumBytes &&
      Number.isSafeInteger(ref.check) &&
      ref.check >= 0 &&
      ref.check <= 0xffffffff
  );
  return ref.bytes;
}

/** @param state - One edition of the book. */
function validate(state: BookSnapshot): void {
  requireBook(Array.isArray(state.pages));
  const meta = header({ ...state, count: state.pages.length });
  let metadata = measured(JSON.stringify({ type: "quirekit-whiteboard-book", version: 1, ...meta })) + 1;
  let total = 0;
  const seen = new Set<string>();
  for (const leaf of state.pages) {
    checkInfo(leaf.info, seen);
    key(leaf.stamp);
    requireBook(Array.isArray(leaf.images));
    let length = size(leaf.body);
    const names = new Set<string>();
    for (const image of leaf.images) {
      requireBook(typeof image.name === "string" && !names.has(image.name));
      names.add(image.name);
      length += size(image.ref) + measured(JSON.stringify(image.name)) + 1;
    }
    length += Math.max(0, names.size - 1);
    requireBook(length <= whiteboardMaximumBytes, "too-large");
    metadata += measured(JSON.stringify(leaf.info));
    total += length + 20;
  }
  requireBook(total + metadata <= bookLimit && metadata <= whiteboardMaximumBytes, "too-large");
}

/** @param raw - Only the book directory. @param id - ID from the trusted store.
 * @returns Validated local manifest with no page payload reads. */
export function directory(raw: string, id: string): Head {
  measured(raw, whiteboardMaximumBytes * 3);
  const value = JSON.parse(raw);
  requireBook(value.version === 1 && value.id === id && Number.isSafeInteger(value.updated));
  key(id);
  key(value.revision);
  validate(value.current);
  if (value.previous !== undefined) validate(value.previous);
  if (value.draft !== undefined) validate(value.draft);
  return value;
}

/** @param head - Current recovery set. @returns Keys kept alive by any recoverable edition. */
export function reachable(head?: Head): Set<string> {
  const keys = new Set<string>();
  for (const state of [head?.current, head?.previous, head?.draft]) {
    if (!state) continue;
    for (const leaf of state.pages) {
      keys.add(leaf.body.key);
      for (const { ref } of leaf.images) keys.add(ref.key);
    }
  }
  return keys;
}

/** @param head - Saved revision and optional draft. @returns The detached public catalog row. */
export function describe(head: Head): WhiteboardBookEntry {
  const { id, revision, updated, current, previous, draft } = head;
  return {
    id,
    revision,
    updated,
    title: current.title,
    draft: !!draft,
    previous: !!previous,
    pages: current.pages.map(({ info, stamp }) => ({ id: info.id, title: info.title, stamp }))
  };
}
