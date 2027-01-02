import { digestOFDBytes } from "../../resources/digest";

// The host, writer and scene have separate byte ownership. Keep at most two
// private copies and let the GC release each with the font that supplied it.
const owners = new Map<number, WeakRef<Uint8Array>>();
const snapshots = new WeakMap<Uint8Array, { readonly bytes: Uint8Array; readonly digest: string }>();

/**
 * @param left - Private snapshot.
 * @param right - Candidate of the same length.
 * @returns Whether every byte matches, including the end of an unaligned buffer.
 */
function identical(left: Uint8Array, right: Uint8Array): boolean {
  let index = 0;
  if (right.byteOffset % 4 === 0) {
    const count = Math.floor(left.length / 4);
    const a = new Uint32Array(left.buffer, left.byteOffset, count);
    const b = new Uint32Array(right.buffer, right.byteOffset, count);
    for (let word = 0; word < count; word++) {
      if (a[word] !== b[word]) return false;
    }
    index = count * 4;
  }
  for (; index < left.length; index++) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

/**
 * Computes the complete program digest across independent copies of a large font.
 * A length match only chooses a candidate. Even the original input can be a mutable view.
 * @param data - Standalone font bytes.
 * @returns The same SHA-256 digest as a fresh read.
 */
export function digestOFDFont(data: Uint8Array): string {
  const size = data.byteLength;
  if (size < 1024 * 1024 || size > 16 * 1024 * 1024 || typeof WeakRef === "undefined") {
    return digestOFDBytes(data);
  }
  const owner = owners.get(size)?.deref();
  const cached = owner && snapshots.get(owner);
  if (cached && identical(cached.bytes, data)) return cached.digest;

  // Work on one owned copy even when the caller supplied a Buffer or a view into a larger file.
  const bytes = new Uint8Array(data);
  const digest = digestOFDBytes(bytes);
  if (owner) snapshots.delete(owner);
  owners.delete(size);
  if (owners.size >= 2) {
    const [oldSize, ref] = owners.entries().next().value!;
    const previous = ref.deref();
    if (previous) snapshots.delete(previous);
    owners.delete(oldSize);
  }
  snapshots.set(data, { bytes, digest });
  owners.set(size, new WeakRef(data));
  return digest;
}
