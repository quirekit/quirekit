import { joinWhiteboardPages } from "@quirekit/whiteboard";
import type { PageState } from "./types";

const size = new WeakMap<object, number>();
const encoder = new TextEncoder();

/**
 * @param value - Immutable element, scene metadata or file table.
 * @returns Byte count of the compact UTF-8 source, reused across undo and redo.
 */
function bytes(value: object): number {
  const known = size.get(value);
  if (known !== undefined) return known;
  const total = encoder.encode(JSON.stringify(value)).byteLength;
  size.set(value, total);
  return total;
}

/**
 * @param state - Complete candidate book, including inactive pages.
 * @param flat - The library stores page identity outside the scene.
 * @returns Byte length of the exact file, without re-encoding old pen points or images.
 */
export function bookBytes(state: PageState, flat = false): number {
  // The immutable original belongs to the book, never to a stroke's byte estimate.
  let content = !flat && state.pdf ? bytes(state.pdf) + ',"pdf":'.length : 0;
  const shell = state.pages.map(page => {
    const { elements, files } = page.scene;
    let n = size.get(elements);
    if (n === undefined) {
      n = Math.max(0, elements.length - 1);
      for (const item of elements) n += bytes(item);
      size.set(elements, n);
    }
    // The empty file table and array brackets are already included in the envelope.
    content += n + bytes(files) - 2;
    return { ...page, scene: { ...page.scene, elements: [], files: {} } };
  });
  return content + encoder.encode(JSON.stringify(flat ? shell[0]!.scene : joinWhiteboardPages(shell, !!state.pdf))).byteLength;
}
