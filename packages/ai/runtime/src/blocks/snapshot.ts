import type { QuireAiBlockDocument, QuireAiBlockSelection, QuireAiBlockSnapshot } from "./types";

/**
 * Reuses the same block identities across snapshots; deleted ids are never reused.
 * @param document - Canonical block port.
 * @returns Lazy snapshot reader.
 */
export function createBlockSnapshots(document: QuireAiBlockDocument): () => QuireAiBlockSnapshot {
  let current: QuireAiBlockSnapshot | undefined;
  let nextId = 0;
  return () => {
    const revision = document.revision();
    if (current?.revision === revision) return current;
    let start = 0;
    const blocks = document.blocks().map((block, index) => {
      const id = current?.byKey.get(block.key)?.id ?? `b${++nextId}`;
      const indexed = { ...block, id, start, index };
      start += block.text.length + 1;
      return indexed;
    });
    current = { revision, blocks, byKey: new Map(blocks.map(block => [block.key, block])),
      byId: new Map(blocks.map(block => [block.id, block])), observed: new Set() };
    return current;
  };
}

/**
 * Maps UTF-16 block edges into reading-order coordinates without joining the whole document.
 * @param snapshot - Retained text units.
 * @param selection - Directed editor range.
 * @returns Ordered range when both edges belong to this snapshot.
 */
export function blockSelectionRange(snapshot: QuireAiBlockSnapshot, selection: QuireAiBlockSelection): { from: number; to: number } | null {
  const { anchor, head } = selection;
  const first = snapshot.byKey.get(anchor.key);
  const last = snapshot.byKey.get(head.key);
  if (!first || !last || anchor.offset < 0 || head.offset < 0 || anchor.offset > first.text.length || head.offset > last.text.length) return null;
  const a = first.start + anchor.offset;
  const b = last.start + head.offset;
  return { from: Math.min(a, b), to: Math.max(a, b) };
}

/**
 * Locates a read position in the retained ordered index.
 * @param snapshot - Retained text units.
 * @param pos - Reading coordinate.
 * @returns Owning block, including its trailing edge.
 */
export function blockAt(snapshot: QuireAiBlockSnapshot, pos: number) {
  let low = 0;
  let high = snapshot.blocks.length;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (snapshot.blocks[middle]!.start <= pos) low = middle + 1;
    else high = middle;
  }
  return snapshot.blocks[low - 1];
}

/**
 * Reads only intersecting text and includes the reading separator between units.
 * @param snapshot - Retained text units.
 * @param from - First reading coordinate.
 * @param to - Exclusive end.
 * @returns Exact substring of the virtual reading projection.
 */
export function sliceBlocks(snapshot: QuireAiBlockSnapshot, from: number, to: number): string {
  const pieces: string[] = [];
  for (let index = blockAt(snapshot, from)?.index ?? 0; index < snapshot.blocks.length; index++) {
    const block = snapshot.blocks[index]!;
    if (block.start >= to) break;
    const end = block.start + block.text.length;
    pieces.push(block.text.slice(Math.max(0, from - block.start), to - block.start));
    if (end < to && index + 1 < snapshot.blocks.length) pieces.push("\n");
  }
  return pieces.join("");
}

/**
 * Cuts a UI or model excerpt without splitting a Unicode surrogate pair.
 * @param text - Full block text.
 * @param offset - First UTF-16 unit of the excerpt.
 * @param limit - Maximum units to include.
 * @returns Excerpt and its next offset when it was clipped.
 */
export function excerptBlock(text: string, offset: number, limit: number): { text: string; nextOffset?: number } {
  const end = offset + limit;
  if (end >= text.length) return { text: text.slice(offset) };
  const excerpt = text.slice(offset, end).replace(/[\uD800-\uDBFF]$/u, "");
  return { text: excerpt, nextOffset: offset + excerpt.length };
}
