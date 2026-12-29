import type { QuirePageEndInfo } from "../types";
import { readQuireMeasuredItemList } from "./item-list";
import type { QuireMeasuredContainerItem, QuireMeasuredContainerPaginationOptions } from "./types";
import type { QuirePendingNote, QuireNoteArea, QuireNotePlacement } from "./notes/types";
import { placeQuireNotes, firstLineHeight, reserveForBody } from "./notes/placement";

export type { QuireNoteArea, QuireNotePlacement } from "./notes/types";
export { registerQuireMeasuredContainerNotes } from "./notes/definitions";

export { findQuireLastNoteCut } from "./notes/placement";

/** Continuation-state key carrying note bodies that continue on the next fragment. */
const pendingNotesKey = "quire.pendingNotes";

/**
 * Starts a fragment's note area with the notes continued from the previous fragment.
 *
 * Continued notes come first, after the continuation separator. They may use
 * all space except one body line, so the fragment still makes body progress.
 *
 * @param options - Container pagination inputs carrying the incoming continuation.
 * @returns Initial note area state.
 */
export function startQuireNoteArea(options: QuireMeasuredContainerPaginationOptions): QuireNoteArea {
  const pending = readQuirePendingNotes(options.incomingEndInfo);
  if (pending.length === 0 || options.notesBelowFlow === true) {
    return { height: 0, overflowing: false };
  }
  const placement = placeQuireNotes(options, [], pending, options.availableHeight - reserveForBody(options));
  return { height: placement.height, overflowing: placement.pending.length > 0 };
}

/**
 * Computes the note area after accepting one item, or null when the item must move on.
 *
 * Every note of the item fits whole, or the first note shows at least one line
 * here and the rest continues. Once a note continues, no further note joins
 * this fragment.
 *
 * @param area - Note area before the item.
 * @param item - Candidate item.
 * @param bodyHeight - Body height including the item.
 * @param options - Container pagination inputs.
 * @returns Note area including the item's notes, or null when they cannot start here.
 */
export function addQuireItemNotes(
  area: QuireNoteArea,
  item: QuireMeasuredContainerItem,
  bodyHeight: number,
  options: QuireMeasuredContainerPaginationOptions
): QuireNoteArea | null {
  const notes = options.notesBelowFlow === true ? [] : item.notes ?? [];
  if (notes.length === 0) {
    return bodyHeight + area.height <= options.availableHeight ? area : null;
  }
  if (area.overflowing) {
    return null;
  }
  const separator = area.height === 0 ? options.noteSeparatorHeight ?? 0 : 0;
  const whole = area.height + separator + notes.reduce((sum, note) => sum + Math.max(0, note.height), 0);
  if (bodyHeight + whole <= options.availableHeight) {
    return { height: whole, overflowing: false };
  }
  const first = notes[0]!;
  const minimum = area.height + separator + firstLineHeight(first) + (first.noticeHeight ?? 0);
  if (first.lines === undefined || bodyHeight + minimum > options.availableHeight) {
    return null;
  }
  return { height: options.availableHeight - bodyHeight, overflowing: true };
}

/**
 * Places the notes of an accepted fragment: continued notes first, then the
 * notes of accepted items in order, splitting at line boundaries when space ends.
 *
 * @param options - Container pagination inputs.
 * @param startIndex - First accepted item.
 * @param endIndex - Exclusive accepted item end.
 * @param bodyHeight - Accepted body height.
 * @returns Note slices, area height and continuation.
 */
export function placeQuireFragmentNotes(
  options: QuireMeasuredContainerPaginationOptions,
  startIndex: number,
  endIndex: number,
  bodyHeight: number
): QuireNotePlacement {
  const fresh: QuirePendingNote[] = [];
  const items = readQuireMeasuredItemList(options.container);
  for (let index = startIndex; index < endIndex; index += 1) {
    for (const note of items.at(index)?.notes ?? []) fresh.push({ id: note.id, consumed: 0 });
  }
  const pending = readQuirePendingNotes(options.incomingEndInfo);
  // Notes below a balanced column band are limited by the page, which admits the band only when they fit there.
  return placeQuireNotes(options, fresh, pending,
    options.notesBelowFlow === true ? Number.POSITIVE_INFINITY : options.availableHeight - bodyHeight);
}

/**
 * Writes the continued notes into resume state for the next fragment.
 *
 * @param endInfo - Resume state at the fragment end.
 * @param pending - Notes continuing on the next fragment.
 * @returns Resume state carrying exactly the given continuation.
 */
export function withQuirePendingNotes(
  endInfo: QuirePageEndInfo,
  pending: readonly QuirePendingNote[]
): QuirePageEndInfo {
  if (pending.length === 0 && endInfo.continuationState?.[pendingNotesKey] === undefined) {
    return endInfo;
  }
  const { [pendingNotesKey]: _previous, ...rest } = endInfo.continuationState ?? {};
  const continuationState = pending.length === 0 ? rest : { ...rest, [pendingNotesKey]: pending };
  const { continuationState: _old, ...base } = endInfo;
  return Object.keys(continuationState).length === 0 ? base : { ...base, continuationState };
}

/**
 * Tells whether notes continue on the next fragment.
 *
 * @param endInfo - Resume state entering that fragment.
 * @returns Whether it carries unfinished notes.
 */
export function hasQuirePendingNotes(endInfo: QuirePageEndInfo): boolean {
  return readQuirePendingNotes(endInfo).length > 0;
}

/**
 * Reads the notes continuing from the previous fragment.
 *
 * @param endInfo - Incoming resume state.
 * @returns Continued notes, possibly empty.
 */
function readQuirePendingNotes(endInfo: QuirePageEndInfo): readonly QuirePendingNote[] {
  const value = endInfo.continuationState?.[pendingNotesKey];
  return Array.isArray(value) ? value as readonly QuirePendingNote[] : [];
}
