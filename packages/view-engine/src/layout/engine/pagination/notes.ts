import {
  createQuireListedMeasuredContainer,
  readQuireMeasuredItemList,
  registerQuireMeasuredContainerNotes,
  type QuireMeasuredContainer,
  type QuireMeasuredContainerItem,
  type QuireMeasuredContainerNote,
  type QuireMeasuredItemList
} from "@quirekit/layout/pagination";
import type { QuireLayoutDocumentPaginationOptions, QuireLayoutPaginationNote } from "./types";

/**
 * Attaches each note to the measured item whose range holds its reference.
 *
 * Returns a new container so cached measured items stay unchanged; notes whose
 * reference lies outside the container are ignored. A container read through a
 * list stays one: only the items that receive notes are replaced, when they are read.
 *
 * @param container - Measured body container.
 * @param notes - Notes with reference positions and measured heights.
 * @returns Container whose items carry their notes.
 */
export function attachQuireMeasuredContainerNotes(
  container: QuireMeasuredContainer,
  notes: readonly QuireLayoutPaginationNote[] | undefined
): QuireMeasuredContainer {
  if (notes === undefined || notes.length === 0) {
    return container;
  }
  const list = readQuireMeasuredItemList(container);
  const listed = !Array.isArray(list);
  const byItem = new Map<number, QuireMeasuredContainerNote[]>();
  for (const note of notes) {
    const index = listed
      ? findQuireMeasuredItemAt(list, note.referencePosition)
      : container.items.findIndex((item) =>
          item.range.from <= note.referencePosition && note.referencePosition < item.range.to);
    if (index < 0) continue;
    const itemNotes = byItem.get(index) ?? [];
    const { referencePosition: _position, ...measured } = note;
    itemNotes.push(measured);
    byItem.set(index, itemNotes);
  }
  if (byItem.size === 0) {
    return container;
  }
  /** @param item - Measured item. @param itemNotes - Notes referenced inside it. @returns The item carrying them. */
  const attach = (item: QuireMeasuredContainerItem, itemNotes: readonly QuireMeasuredContainerNote[]): QuireMeasuredContainerItem =>
    ({ ...item, notes: [...(item.notes ?? []), ...itemNotes] });
  if (!listed) {
    return {
      ...container,
      items: container.items.map((item, index) => {
        const itemNotes = byItem.get(index);
        return itemNotes === undefined ? item : attach(item, itemNotes);
      })
    };
  }
  const attached = new Map<number, QuireMeasuredContainerItem>();
  const noted = createQuireListedMeasuredContainer(container, {
    length: list.length,
    at(index) {
      const itemNotes = byItem.get(index);
      if (itemNotes === undefined) return list.at(index);
      let item = attached.get(index);
      if (item === undefined) {
        item = attach(list.at(index)!, itemNotes);
        attached.set(index, item);
      }
      return item;
    }
  });
  // Pagination looks notes up by id; the items carrying them are known here,
  // so it does not have to visit every item to find them.
  const notedList = readQuireMeasuredItemList(noted);
  registerQuireMeasuredContainerNotes(noted, [...byItem.keys()].sort((left, right) => left - right)
    .flatMap((index) => notedList.at(index)!.notes ?? []));
  return noted;
}

/**
 * Finds the item whose range holds a document position.
 *
 * Measured items follow each other in document order, so the first item
 * ending behind the position is the only one that can hold it.
 *
 * @param list - Measured items in source order.
 * @param position - Document position.
 * @returns Index of the item holding the position, or -1.
 */
function findQuireMeasuredItemAt(list: QuireMeasuredItemList, position: number): number {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (list.at(middle)!.range.to > position) high = middle;
    else low = middle + 1;
  }
  const item = list.at(low);
  return item !== undefined && item.range.from <= position ? low : -1;
}

/**
 * Creates the cache-key suffix covering note placement inputs.
 *
 * @param options - Pagination options carrying notes and the separator height.
 * @returns Empty for note-free documents, otherwise a stable suffix.
 */
export function createQuireNotesKey(
  options: Pick<QuireLayoutDocumentPaginationOptions, "notes" | "noteSeparatorHeight" | "noteContinuationSeparatorHeight">
): string {
  if (options.notes === undefined || options.notes.length === 0) {
    return "";
  }
  return `|notes:${options.noteSeparatorHeight ?? 0}:${options.noteContinuationSeparatorHeight ?? 0}:${options.notes
    .map((note) => `${note.id},${note.referencePosition},${note.height},${note.noticeHeight ?? 0},${(note.lines ?? []).join("/")}`).join(";")}`;
}
