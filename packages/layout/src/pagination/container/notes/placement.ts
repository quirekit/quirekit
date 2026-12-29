import { readQuireMeasuredItemList } from "../item-list";
import type { QuireMeasuredContainerNote, QuireMeasuredContainerPaginationOptions, QuirePageNote } from "../types";
import type { QuireNotePlacement, QuirePendingNote } from "./types";
import { readQuireNoteDefinitions } from "./definitions";

/** Height a note may lack and still fit: accepting lines and placing notes add their heights up in another order. */
const fitTolerance = 0.01;

/**
 * Places continued notes then fresh notes into the available note space.
 *
 * @param options - Container pagination inputs.
 * @param fresh - Notes referenced on this fragment, in order.
 * @param pending - Notes continued from the previous fragment.
 * @param space - Height available to the note area.
 * @returns Placement, area height and the notes still to place.
 */
export function placeQuireNotes(
  options: QuireMeasuredContainerPaginationOptions,
  fresh: readonly QuirePendingNote[],
  pending: readonly QuirePendingNote[],
  space: number
): QuireNotePlacement {
  const queue = [...pending.map((note) => ({ ...note, continuation: true })),
    ...fresh.map((note) => ({ ...note, continuation: false }))];
  if (queue.length === 0) {
    return { notes: [], height: 0, pending: [] };
  }
  // Definitions are indexed over the whole container, so only a fragment that places notes asks for them.
  const definitions = readQuireNoteDefinitions(options.container);
  const separator = pending.length > 0
    ? options.noteContinuationSeparatorHeight ?? options.noteSeparatorHeight ?? 0
    : options.noteSeparatorHeight ?? 0;
  const limit = space + fitTolerance;
  const placed: QuirePageNote[] = [];
  const carry: QuirePendingNote[] = [];
  let height = separator;
  for (const entry of queue) {
    const definition = definitions.get(entry.id);
    if (definition === undefined) continue;
    const remaining = Math.max(0, definition.height - entry.consumed);
    if (carry.length > 0) {
      carry.push({ id: entry.id, consumed: entry.consumed });
      continue;
    }
    if (height + remaining <= limit) {
      placed.push({ id: entry.id, offset: entry.consumed, height: remaining, continuation: entry.continuation });
      height += remaining;
      continue;
    }
    // A note that continues ends this fragment's area with its continuation notice.
    const notice = definition.noticeHeight ?? 0;
    const cut = findQuireLastNoteCut(definition, entry.consumed, limit - height - notice);
    // The first note of an area always makes progress: an indivisible or
    // first-line-too-tall note overflows rather than continuing forever.
    if (cut === entry.consumed && placed.length === 0) {
      placed.push({ id: entry.id, offset: entry.consumed, height: remaining, continuation: entry.continuation });
      height += remaining;
      continue;
    }
    if (cut > entry.consumed) {
      placed.push({ id: entry.id, offset: entry.consumed, height: cut - entry.consumed, continuation: entry.continuation });
      height += cut - entry.consumed + notice;
    }
    carry.push({ id: entry.id, consumed: Math.max(entry.consumed, cut) });
  }
  return { notes: placed, height: placed.length === 0 ? 0 : height, pending: carry };
}

/**
 * Finds the last line boundary that fits below a note offset.
 *
 * @param note - Note definition with line boundaries.
 * @param offset - Height of the note already placed.
 * @param room - Height available for more of the note.
 * @returns Note offset after the last fitting line, or the offset when none fits.
 */
export function findQuireLastNoteCut(note: QuireMeasuredContainerNote, offset: number, room: number): number {
  let cut = offset;
  for (const boundary of note.lines ?? []) {
    if (boundary <= offset) continue;
    if (boundary - offset > room) break;
    cut = boundary;
  }
  return cut;
}

/**
 * Reads the height of a note's first line.
 *
 * @param note - Note definition.
 * @returns First line height, or the whole note for an indivisible note.
 */
export function firstLineHeight(note: QuireMeasuredContainerNote): number {
  return note.lines?.[0] ?? note.height;
}

/**
 * Height kept free for one body line when continued notes fill a fragment.
 *
 * @param options - Container pagination inputs.
 * @returns Height of the first item to place, or 0 at the container end.
 */
export function reserveForBody(options: QuireMeasuredContainerPaginationOptions): number {
  return Math.max(0, readQuireMeasuredItemList(options.container).at(options.startIndex)?.height ?? 0);
}
