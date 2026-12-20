/**
 * Moves the trailing child index of a path-based node identity.
 *
 * The last path element of an identity is the node's index in its parent, so a
 * node that keeps its parent but gains or loses earlier siblings is the same
 * identity with that index moved.
 *
 * @param id - Path-based identity ending in the sibling index.
 * @param indexDelta - Current minus recorded index of the node in its parent.
 * @returns Identity of the node at its current index.
 */
export function shiftQuireDocumentNodeIdIndex(id: string, indexDelta: number): string {
  if (indexDelta === 0) return id;
  const at = id.lastIndexOf("-");
  const text = id.slice(at + 1);
  const index = Number(text);
  if (at < 0 || !/^\d+$/.test(text) || index + indexDelta < 0) {
    throw new RangeError(`Node identity "${id}" carries no child index that can move by ${indexDelta}.`);
  }
  return `${id.slice(0, at + 1)}${index + indexDelta}`;
}
